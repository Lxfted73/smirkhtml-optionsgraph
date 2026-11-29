#!/usr/bin/env node
/**
 * WebKit iPhone (402×874) shot of the Smile-page 25ΔP / 25ΔC markers. The chart dots are the 25Δ put
 * (white) and 25Δ call (brass) only; the old 90% dot was dropped (AGENTS.md, smileReadMarkers), and the
 * wing readout under the chart lists each marked strike's vol and Black-76 price.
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

  const dock = await page.getByTestId("chart-dock").innerText();
  for (const label of ["25ΔP", "25ΔC"]) {
    if (!dock.includes(label)) failures.push(`missing chart/readout label: ${label}`);
  }
  // The 90% point is no longer drawn as a dot or labelled on the chart.
  const svgText = await page.evaluate(() =>
    [...document.querySelectorAll("[data-testid=chart-dock] svg text")].map((t) => t.textContent ?? ""),
  );
  if (svgText.some((t) => t.trim() === "90%")) failures.push("chart still labels a 90% dot");
  // Each marked strike shows its vol and price in the wing readout.
  const wings = page.getByTestId("smile-wing-readout");
  if (!(await wings.count())) failures.push("wing readout missing");
  else {
    const text = await wings.innerText();
    if (!/25Δ ?P|25ΔP|25Δ put/.test(text) || !/25Δ ?C|25ΔC|25Δ call/.test(text)) {
      failures.push(`wing readout does not name both 25Δ strikes: ${text}`);
    }
    if (!/%/.test(text)) failures.push(`wing readout has no vols: ${text}`);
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
