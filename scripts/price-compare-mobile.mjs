#!/usr/bin/env node
/**
 * WebKit iPhone (402×874) shots of Price Compare (ghost curves).
 * Usage:
 *   PRICE_COMPARE_URL=http://127.0.0.1:8080/price node scripts/price-compare-mobile.mjs
 */
import { mkdirSync } from "node:fs";
import { webkit } from "playwright";

const url = process.env.PRICE_COMPARE_URL || "http://127.0.0.1:8080/price";
const shotDir = process.env.PRICE_COMPARE_SHOTS || "/workspace/smirkgrokhtml-shots";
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
  await pad(300);
}

async function setLever(page, label, value) {
  const typeBtn = page.getByRole("button", { name: `Type ${label} value` });
  await typeBtn.scrollIntoViewIfNeeded();
  await reveal(page, "price-compare");
  await typeBtn.click();
  const input = page.getByRole("textbox", { name: `${label} value` });
  await input.waitFor({ state: "visible", timeout: 5000 });
  await input.fill(String(value));
  await input.press("Enter");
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

function checkOverflow(tag, overflow) {
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    failures.push(
      `${tag} horizontal overflow: scrollWidth ${overflow.scrollWidth} > ${overflow.clientWidth}`,
    );
  }
}

try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.getByTestId("help-fab").waitFor({ state: "visible", timeout: 20000 });
  await page.getByTestId("price-compare").waitFor({ state: "visible", timeout: 20000 });
  await pad(400);

  const caseSwitch = page.getByRole("switch", { name: "Case" });
  if ((await caseSwitch.getAttribute("aria-checked")) === "true") {
    await caseSwitch.click();
    await pad(300);
  }

  const pin = page.getByTestId("price-compare-pin");
  const clear = page.getByTestId("price-compare-clear");
  if (await pin.isDisabled()) failures.push("Pin should be enabled in free practice");
  if (!(await clear.isDisabled())) failures.push("Clear should start disabled with no pins");

  const hint = (await page.getByTestId("price-compare").innerText()).trim();
  if (!/Pin, then change time or rate to see how they relate/.test(hint)) {
    failures.push(`free-practice hint was: ${hint}`);
  }

  await reveal(page, "price-compare");
  await page.screenshot({ path: `${shotDir}/price-compare-ready.png`, fullPage: false });

  await pin.click();
  await pad(250);
  const firstChips = (await page.getByTestId("price-compare-chips").innerText()).trim();
  if (!/30d/.test(firstChips) || !/r=4%/.test(firstChips)) {
    failures.push(`after first pin, chips were: ${firstChips}`);
  }

  await setLever(page, "Days to expiry (T)", 180);
  await reveal(page, "price-compare");
  const afterDays = (await page.getByTestId("price-compare-chips").innerText()).trim();
  if (afterDays !== "30d") {
    failures.push(`after changing days to 180, expected chip '30d', got: ${afterDays}`);
  }
  await page.screenshot({ path: `${shotDir}/price-compare-days.png`, fullPage: false });

  await pin.click();
  await pad(250);
  await setLever(page, "Rate (r)", 0);
  await reveal(page, "price-compare");
  const afterRate = (await page.getByTestId("price-compare-chips").innerText())
    .replace(/\s+/g, " ")
    .trim();
  if (!/30d/.test(afterRate) || !/r=4%/.test(afterRate)) {
    failures.push(`after changing rate to 0, chips were: ${afterRate}`);
  }
  await pin.click();
  await pad(250);
  const three = (await page.getByTestId("price-compare-chips").innerText())
    .replace(/\s+/g, " ")
    .trim();
  if (!/30d/.test(three) || !/r=4%/.test(three) || !/r=0%/.test(three)) {
    failures.push(`after three pins, chips were: ${three}`);
  }
  if (!(await pin.isDisabled())) failures.push("Pin should disable once three ghosts are pinned");
  await page.screenshot({ path: `${shotDir}/price-compare-stacked.png`, fullPage: false });

  let overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  checkOverflow("stacked", overflow);

  await caseSwitch.click();
  await pad(300);
  if (await page.getByTestId("price-compare-chips").count()) {
    failures.push("chips should clear when Case turns on");
  }
  if (!(await pin.isDisabled()) || !(await clear.isDisabled())) {
    failures.push("Pin and Clear should be disabled in Case mode");
  }
  const caseHint = (await page.getByTestId("price-compare").innerText()).trim();
  if (!/free practice/.test(caseHint)) {
    failures.push(`Case-mode note was: ${caseHint}`);
  }
  await reveal(page, "price-compare");
  await page.screenshot({ path: `${shotDir}/price-compare-case-on.png`, fullPage: false });

  overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  checkOverflow("case-on", overflow);
} catch (err) {
  failures.push(String(err && err.stack ? err.stack : err));
  await page
    .screenshot({ path: `${shotDir}/price-compare-error.png`, fullPage: true })
    .catch(() => {});
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("price-compare mobile checks failed:");
  for (const line of failures) console.error("- " + line);
  process.exit(1);
}
console.log("price-compare mobile checks passed");
console.log(
  "shots: " +
    shotDir +
    "/price-compare-ready.png, price-compare-days.png, price-compare-stacked.png, price-compare-case-on.png",
);
