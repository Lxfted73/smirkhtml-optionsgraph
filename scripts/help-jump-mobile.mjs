#!/usr/bin/env node
/**
 * WebKit iPhone (402×874, isMobile, hasTouch) taps for the help menu, Stuck
 * link, and Back. Asserts each target sits just under the sticky nav, not mid
 *-screen under the chart. Usage:
 *   HELP_JUMP_URL=http://127.0.0.1:8080 node scripts/help-jump-mobile.mjs
 */
import { mkdirSync } from "node:fs";
import { webkit } from "playwright";

const url = process.env.HELP_JUMP_URL || "http://127.0.0.1:8080/price";
const shotDir = process.env.HELP_JUMP_SHOTS || "/workspace/smirkgrokhtml-shots";
mkdirSync(shotDir, { recursive: true });

const ITEMS = [
  { label: "How to read the graph", id: "how-to-read" },
  { label: "Definitions", id: "definitions" },
  { label: "Equations", id: "equations" },
];

function pad(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sectionInfo(page, id) {
  return page.evaluate((sectionId) => {
    const el = document.getElementById(sectionId);
    const nav = document.querySelector("[data-testid=app-nav]");
    const dock = document.querySelector("[data-testid=chart-dock]");
    if (!el) return { missing: true };
    const r = el.getBoundingClientRect();
    const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
    const dockRect = dock ? dock.getBoundingClientRect() : null;
    return {
      missing: false,
      top: r.top,
      bottom: r.bottom,
      navBottom,
      scrollY: window.scrollY,
      dockTop: dockRect && dockRect.bottom > 0 ? dockRect.top : null,
      dockBottom: dockRect && dockRect.bottom > 0 ? dockRect.bottom : null,
      inView: r.top < window.innerHeight && r.bottom > 0,
    };
  }, id);
}

async function waitSettled(page, id, timeoutMs = 4000) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeoutMs) {
    last = await sectionInfo(page, id);
    if (!last.missing && last.inView && last.top >= last.navBottom - 2 && last.top <= last.navBottom + 24) {
      const covered = last.dockBottom != null && last.top < last.dockBottom - 1;
      if (!covered) return last;
    }
    await pad(50);
  }
  return last;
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
  await pad(500);

  async function goTop() {
    await page.evaluate(() => window.scrollTo(0, 0));
    await pad(200);
  }

  const stuck = page.getByTestId("stuck-link");
  await stuck.tap();
  const afterStuck = await waitSettled(page, "definitions");
  await page.screenshot({ path: `${shotDir}/help-stuck.png` });
  if (!(afterStuck && afterStuck.inView && afterStuck.top >= afterStuck.navBottom - 2 && afterStuck.top <= afterStuck.navBottom + 24)) {
    failures.push(`Stuck link did not land Definitions under the nav: ${JSON.stringify(afterStuck)}`);
  }

  const back = page.getByTestId("help-back");
  if (await back.isVisible().catch(() => false)) {
    await back.tap();
    await pad(400);
    const y = await page.evaluate(() => window.scrollY);
    if (y > 80) failures.push(`Back after Stuck left scrollY at ${y}`);
    await page.screenshot({ path: `${shotDir}/help-back.png` });
  } else {
    failures.push("Back was not visible after Stuck");
    await goTop();
  }

  for (const item of ITEMS) {
    await goTop();
    await page.getByTestId("help-fab").waitFor({ state: "visible", timeout: 3000 });
    await page.getByTestId("help-fab").tap();
    const menu = page.getByTestId("help-menu");
    await menu.waitFor({ state: "visible", timeout: 3000 });
    await menu.getByRole("menuitem", { name: item.label }).tap();
    const info = await waitSettled(page, item.id);
    await page.screenshot({ path: `${shotDir}/help-${item.id}.png` });
    const ok =
      info &&
      info.inView &&
      info.top >= info.navBottom - 2 &&
      info.top <= info.navBottom + 24 &&
      !(info.dockBottom != null && info.top < info.dockBottom - 1);
    if (!ok) failures.push(`Menu "${item.label}" did not land under the nav: ${JSON.stringify(info)}`);

    const backBtn = page.getByTestId("help-back");
    if (await backBtn.isVisible().catch(() => false)) {
      await backBtn.tap();
      await pad(400);
      const y = await page.evaluate(() => window.scrollY);
      if (y > 80) failures.push(`Back after ${item.label} left scrollY at ${y}`);
    } else {
      failures.push(`Back was not visible after ${item.label}`);
    }
  }

  // Greeks deeper notes, if the running app already has that section.
  const probeUrl = url.replace(/\/price\/?(\?.*)?$/, "/greeks");
  if (probeUrl !== url) {
    await page.goto(probeUrl.replace(/\/greeks.*/, "/greeks"), { waitUntil: "domcontentloaded", timeout: 30000 });
    await pad(500);
    const hasNotes = await page.evaluate(() => Boolean(document.getElementById("deeper-notes")));
    if (hasNotes) {
      const fab = page.getByTestId("help-fab");
      await fab.tap();
      const menu = page.getByTestId("help-menu");
      await menu.waitFor({ state: "visible", timeout: 3000 });
      await menu.getByRole("menuitem", { name: "Deeper notes" }).tap();
      const info = await waitSettled(page, "deeper-notes");
      await page.screenshot({ path: `${shotDir}/help-deeper-notes.png` });
      const ok = info && info.inView && info.top >= info.navBottom - 2 && info.top <= info.navBottom + 24;
      if (!ok) failures.push(`Deeper notes did not land under the nav: ${JSON.stringify(info)}`);
    }
  }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(JSON.stringify({ ok: false, failures }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, url, shotDir }, null, 2));
