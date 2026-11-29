#!/usr/bin/env node
/**
 * WebKit iPhone (402×874): with a case on, the Greeks (and Book) chart dock pins a one-line target:
 * which Greek, its band, and your live value (both at L5). Scrolled down to the levers it must stay
 * on screen and fit on one line. Book answer cases never show the hidden band.
 * Usage: DOCK_TARGET_URL=http://127.0.0.1:8080 node scripts/dock-target-mobile.mjs
 */
import { webkit } from "playwright";

const base = process.env.DOCK_TARGET_URL || "http://127.0.0.1:8080";
const shots = process.env.DOCK_TARGET_SHOTS || "/workspace";
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? "ok  " : "FAIL", m); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await webkit.launch();
const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();

async function check(path, testId, levers, shot, expect) {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await wait(900);
  await page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 500, behavior: "instant" });
  }, levers);
  await wait(500);
  const info = await page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      text: el.getAttribute("aria-label"),
      visible: r.top >= 0 && r.bottom <= window.innerHeight && r.height > 0,
      oneLine: r.height <= 24,
      fits: el.scrollWidth <= el.clientWidth + 1,
      parts: el.querySelectorAll(`[data-testid="${id}-part"]`).length,
      scrolled: window.scrollY,
    };
  }, testId);
  console.log(path, JSON.stringify(info));
  ok(info && info.scrolled > 150 && info.visible, `${path}: target pinned on screen after scrolling to the levers`);
  ok(info && info.oneLine, `${path}: one line`);
  ok(info && info.fits, `${path}: fits 402px without scrolling`);
  if (expect) expect(info);
  await page.screenshot({ path: `${shots}/${shot}` });
}

await check("/greeks?case=51234", "greeks-dock-target", "greeks-levers", "greeks-dock-target-l5-402.png", (i) => {
  ok(i.parts === 2, "Greeks L5 shows both targets");
  ok(/now [−-]?\d/.test(i.text), "live value shown");
});
await check("/greeks?case=11234", "greeks-dock-target", "greeks-levers", "greeks-dock-target-l1-402.png", (i) => {
  ok(i.parts === 1 && /band \d.* to /.test(i.text), "Greeks L1: one target with its band");
});
await check("/book?case=50108", "book-dock-target", "book-levers", "book-dock-target-limit-402.png", (i) => {
  ok(i.parts === 2 && /Vega band \$/.test(i.text), "Book limit L5: vega and delta bands");
});
await check("/book?case=10000", "book-dock-target", "book-check", "book-dock-target-answer-402.png", (i) => {
  ok(/band hidden/.test(i.text) && !/band [−\d$]/.test(i.text), "Book answer case keeps the band hidden");
});
await browser.close();
if (fails.length) { console.error(`${fails.length} failed`); process.exit(1); }
console.log("all ok");
