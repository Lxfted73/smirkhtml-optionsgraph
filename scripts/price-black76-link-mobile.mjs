#!/usr/bin/env node
/**
 * WebKit iPhone (402×874) check for the Price-page Black-76 link by the readout.
 * Usage:
 *   PRICE_BLACK76_URL=http://127.0.0.1:8080/price node scripts/price-black76-link-mobile.mjs
 */
import { mkdirSync } from "node:fs";
import { webkit } from "playwright";

const url = process.env.PRICE_BLACK76_URL || "http://127.0.0.1:8080/price";
const shotDir = process.env.PRICE_BLACK76_SHOTS || "/workspace/smirkgrokhtml-shots";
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

async function tapVisible(page, locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("tapVisible: element has no box");
  if (box.y + box.height * 0.5 < 0 || box.y > 874) {
    throw new Error(`tapVisible: element is off-screen at y=${box.y}`);
  }
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.5);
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
  await page.getByTestId("price-black76-link").waitFor({ state: "attached", timeout: 20000 });
  await pad(400);
  await reveal(page, "price-black76-row");

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    failures.push(`horizontal overflow: scrollWidth ${overflow.scrollWidth} > ${overflow.clientWidth}`);
  }

  const link = page.getByTestId("price-black76-link");
  if (!(await link.isVisible())) failures.push("Black-76 link by the readout was not visible");
  const linkText = (await link.innerText()).trim();
  if (linkText !== "Black-76") failures.push(`readout link text was: ${linkText}`);

  const deeper = page.getByTestId("price-black76-row").getByTestId("greeks-deeper-link-inline");
  if (!(await deeper.isVisible())) failures.push("Go deeper on Greeks link missing by the readout");

  await page.screenshot({ path: `${shotDir}/price-black76-link.png`, fullPage: false });

  await tapVisible(page, link);
  await pad(500);

  const landed = await page.evaluate(() => {
    const nav = document.querySelector("[data-testid=app-nav]");
    const dock = document.querySelector("[data-testid=chart-dock]");
    const target = document.getElementById("def-black-76");
    if (!target) return { ok: false, reason: "def-black-76 missing" };
    const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
    const dockBox = dock ? dock.getBoundingClientRect() : null;
    const dockSticky = dockBox && dockBox.top <= navBottom + 1 && dockBox.bottom > navBottom;
    const box = target.getBoundingClientRect();
    const cover = dockSticky ? dockBox.bottom : navBottom;
    if (box.top < cover - 2) {
      return { ok: false, reason: `definition is under chrome: top=${box.top.toFixed(1)} cover=${cover.toFixed(1)}` };
    }
    if (box.top > 874) return { ok: false, reason: `definition is below the fold: top=${box.top.toFixed(1)}` };
    const text = target.innerText;
    if (!/Black-76/.test(text) || !/forward price/.test(text)) {
      return { ok: false, reason: `definition text was: ${text.slice(0, 180)}` };
    }
    if (!/Go deeper on Greeks/.test(text)) {
      return { ok: false, reason: "definition is missing the Greeks link" };
    }
    return { ok: true };
  });
  if (!landed.ok) failures.push(landed.reason);
} catch (err) {
  failures.push(String(err && err.stack ? err.stack : err));
  await page.screenshot({ path: `${shotDir}/price-black76-link-error.png`, fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("price-black76-link mobile checks failed:");
  for (const line of failures) console.error("- " + line);
  process.exit(1);
}
console.log("price-black76-link mobile checks passed");
console.log("shot: " + shotDir + "/price-black76-link.png");
