#!/usr/bin/env node
/**
 * WebKit iPhone (402×874) shot of the Smile-page 90% / 25ΔP / 25ΔC markers.
 * Usage:
 *   SMILE_MARK_URL=http://127.0.0.1:8080/smile node scripts/smile-markers-mobile.mjs
 */
import { mkdirSync } from "node:fs";
import { webkit } from "playwright";

const url = process.env.SMILE_MARK_URL || "http://127.0.0.1:8080/smile";
const shotDir = process.env.SMILE_MARK_SHOTS || "/workspace/smirkgrokhtml-shots";
mkdirSync(shotDir, { recursive: true });

const browser = await webkit.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 402, height: 874 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
});
const page = await context.newPage();
const failures = [];

try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.getByTestId("help-fab").waitFor({ state: "visible", timeout: 20000 });
  await page.getByTestId("chart-dock").waitFor({ state: "attached", timeout: 20000 });
  await page.evaluate(() => {
    const el = document.querySelector("[data-testid=chart-dock]");
    const nav = document.querySelector("[data-testid=app-nav]");
    const navH = nav ? nav.getBoundingClientRect().height : 0;
    const root = document.scrollingElement ?? document.documentElement;
    if (!el) return;
    const top = el.getBoundingClientRect().top + root.scrollTop;
    root.scrollTo(0, Math.max(0, top - navH - 4));
  });
  await new Promise((resolve) => setTimeout(resolve, 500));

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    failures.push(`horizontal overflow: scrollWidth ${overflow.scrollWidth} > ${overflow.clientWidth}`);
  }

  const body = await page.locator("body").innerText();
  for (const label of ["90%", "25ΔP", "25ΔC"]) {
    if (!body.includes(label)) failures.push(`missing label or caption text: ${label}`);
  }
  if (!body.includes("K = 0.90") && !body.includes("K = 0.90×F")) {
    // The readout should tie the 90% skew number to the 90% dot.
    if (!/90% skew/.test(body) || !/90% dot/.test(body)) {
      failures.push("readout does not tie the 90% skew number to the 90% dot");
    }
  }

  await page.screenshot({
    path: `${shotDir}/smile-markers-402.png`,
    fullPage: false,
  });
} catch (err) {
  failures.push(String(err?.stack ?? err));
  await page.screenshot({ path: `${shotDir}/smile-markers-error.png`, fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(`wrote ${shotDir}/smile-markers-402.png`);
