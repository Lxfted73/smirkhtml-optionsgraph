#!/usr/bin/env node
/**
 * WebKit iPhone (402×874) shots of the Strategies page.
 * Usage:
 *   STRATEGIES_URL=http://127.0.0.1:8080/strategies node scripts/strategies-mobile.mjs
 */
import { mkdirSync } from "node:fs";
import { webkit } from "playwright";

const url = process.env.STRATEGIES_URL || "http://127.0.0.1:8080/strategies";
const shotDir = process.env.STRATEGIES_SHOTS || "/workspace/smirkgrokhtml-shots";
mkdirSync(shotDir, { recursive: true });

function pad(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function reveal(page, id) {
  await page.evaluate((sectionId) => {
    const el = document.getElementById(sectionId) ?? document.querySelector(`[data-testid="${sectionId}"]`);
    if (!el) return;
    const nav = document.querySelector("[data-testid=app-nav]");
    const navH = nav ? nav.getBoundingClientRect().height : 0;
    const root = document.scrollingElement ?? document.documentElement;
    const top = el.getBoundingClientRect().top + root.scrollTop;
    root.scrollTo(0, Math.max(0, top - navH - 8));
  }, id);
  await pad(300);
}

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
  await pad(400);

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    failures.push(`horizontal overflow: scrollWidth ${overflow.scrollWidth} > ${overflow.clientWidth}`);
  }

  const navItems = await page.locator("[data-testid=app-nav] a").allTextContents();
  if (!navItems.some((t) => t.includes("Strategies"))) {
    failures.push(`nav missing Strategies: ${navItems.join(", ")}`);
  }
  const strategiesTab = page.locator("[data-testid=app-nav] a", { hasText: "Strategies" });
  const tabBox = await strategiesTab.boundingBox();
  if (!tabBox) failures.push("Strategies nav tab has no box");
  else if (tabBox.x + tabBox.width * 0.5 < 0 || tabBox.x > 402) {
    failures.push(`Strategies nav tab is off-screen at x=${tabBox.x}`);
  }

  await page.screenshot({ path: `${shotDir}/strategies-top.png`, fullPage: false });

  await reveal(page, "explore-payoff");
  const collar = page.getByTestId("strategy-chip-collar");
  const box = await collar.boundingBox();
  if (!box) failures.push("collar chip has no box");
  else await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await pad(250);
  const readout = (await page.getByTestId("strategy-readout").innerText()).trim();
  if (!/Collar P\/L/.test(readout) && !/collar/i.test(readout)) {
    failures.push(`after collar chip, readout was: ${readout}`);
  }
  await page.screenshot({ path: `${shotDir}/strategies-payoff.png`, fullPage: false });

  await reveal(page, "delta-hedge");
  await pad(200);
  const hedge = (await page.getByTestId("delta-hedge-readout").innerText()).trim();
  if (!/sell/.test(hedge) || !/ATM calls/.test(hedge)) {
    failures.push(`delta-hedge readout was: ${hedge}`);
  }
  await page.screenshot({ path: `${shotDir}/strategies-delta.png`, fullPage: false });

  await page.evaluate(() => window.scrollTo(0, 0));
  await pad(200);
  const fab = page.getByTestId("help-fab");
  const fabBox = await fab.boundingBox();
  if (fabBox) await page.touchscreen.tap(fabBox.x + fabBox.width / 2, fabBox.y + fabBox.height / 2);
  await pad(200);
  const menu = page.getByTestId("help-menu");
  if (!(await menu.isVisible())) failures.push("help menu did not open");
  else {
    const items = (await menu.innerText()).trim();
    for (const label of ["How to read the graph", "Definitions", "Equations"]) {
      if (!items.includes(label)) failures.push(`help menu missing ${label}: ${items}`);
    }
    if (items.includes("Deeper notes")) failures.push(`help menu should not list Deeper notes: ${items}`);
  }
  await page.screenshot({ path: `${shotDir}/strategies-help.png`, fullPage: false });
} catch (err) {
  failures.push(String(err?.stack ?? err));
  await page.screenshot({ path: `${shotDir}/strategies-error.png`, fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("strategies mobile checks failed:");
  for (const line of failures) console.error("- " + line);
  process.exit(1);
}
console.log("strategies mobile checks passed");
console.log(`shots: ${shotDir}/strategies-top.png, strategies-payoff.png, strategies-delta.png, strategies-help.png`);
