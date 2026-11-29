#!/usr/bin/env node
/**
 * WebKit iPhone (402×874) check for the Price scenario dropdown.
 * Usage:
 *   PRICE_SCENARIOS_URL=http://127.0.0.1:8080/price node scripts/price-scenarios-mobile.mjs
 */
import { mkdirSync } from "node:fs";
import { webkit } from "playwright";

const url = process.env.PRICE_SCENARIOS_URL || "http://127.0.0.1:8080/price";
const shotDir = process.env.PRICE_SCENARIOS_SHOTS || "/workspace/smirkgrokhtml-shots";
mkdirSync(shotDir, { recursive: true });

function pad(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function reveal(page, testId) {
  await page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return;
    const nav = document.querySelector("[data-testid=app-nav]");
    const dock = document.querySelector("[data-testid=chart-dock]");
    const navH = nav ? nav.getBoundingClientRect().height : 0;
    const insideDock = Boolean(el.closest("[data-testid=chart-dock]"));
    const dockH = dock && !insideDock ? dock.getBoundingClientRect().height : 0;
    const root = document.scrollingElement ?? document.documentElement;
    const top = el.getBoundingClientRect().top + root.scrollTop;
    root.scrollTo(0, Math.max(0, top - navH - dockH - 8));
  }, testId);
  await pad(250);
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
  await page.getByTestId("price-presets").waitFor({ state: "attached", timeout: 20000 });
  await pad(400);
  // With a case on, presets sit in a closed "Examples" disclosure below the levers: open it first.
  const examples = page.getByTestId("case-examples");
  if ((await examples.count()) && !(await examples.evaluate((d) => d.open))) {
    await examples.evaluate((d) => {
      d.open = true;
    });
    await pad(250);
  }
  await reveal(page, "price-presets");

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    failures.push(`horizontal overflow: scrollWidth ${overflow.scrollWidth} > ${overflow.clientWidth}`);
  }

  const select = page.getByTestId("price-preset-select");
  if (!(await select.isVisible())) failures.push("scenario select was not visible");

  const optionCount = await select.locator("option").count();
  // placeholder + 25 scenarios
  if (optionCount < 21) failures.push(`expected 21+ options, got ${optionCount}`);

  const groupCount = await select.locator("optgroup").count();
  if (groupCount !== 5) failures.push(`expected 5 optgroups, got ${groupCount}`);

  await select.selectOption("crude-futures");
  await pad(300);
  await reveal(page, "price-presets");
  const desc = page.getByTestId("price-preset-desc");
  if (!(await desc.isVisible())) failures.push("description missing after picking Crude futures");
  else {
    const text = (await desc.innerText()).trim();
    if (!/futures/i.test(text) || !/illustrative/i.test(text)) {
      failures.push(`crude description was: ${text}`);
    }
  }
  const selected = await select.inputValue();
  if (selected !== "crude-futures") failures.push(`select value was: ${selected}`);
  await page.screenshot({ path: `${shotDir}/price-scenarios-crude.png`, fullPage: false });

  await select.selectOption("calm-blue-chip");
  await pad(250);
  await reveal(page, "price-presets");
  const calm = (await desc.innerText()).trim();
  if (!/blue-chip|12% vol/i.test(calm)) failures.push(`calm description was: ${calm}`);
  await page.screenshot({ path: `${shotDir}/price-scenarios-calm.png`, fullPage: false });

  await select.selectOption("meme-high-iv");
  await pad(250);
  await reveal(page, "price-presets");
  const meme = (await desc.innerText()).trim();
  if (!/meme/i.test(meme)) failures.push(`meme description was: ${meme}`);
  await page.screenshot({ path: `${shotDir}/price-scenarios-meme.png`, fullPage: false });
} catch (err) {
  failures.push(String(err && err.stack ? err.stack : err));
  await page.screenshot({ path: `${shotDir}/price-scenarios-error.png`, fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("price-scenarios mobile checks failed:");
  for (const line of failures) console.error("- " + line);
  process.exit(1);
}
console.log("price-scenarios mobile checks passed");
console.log(
  "shots: " +
    shotDir +
    "/price-scenarios-crude.png, price-scenarios-calm.png, price-scenarios-meme.png",
);
