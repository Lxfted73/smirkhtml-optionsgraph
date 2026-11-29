#!/usr/bin/env node
/**
 * WebKit iPhone (402×874, isMobile, hasTouch) check for collapsible definitions and the inside glow.
 * On each page: scroll into the middle of the open Definitions section, check the sticky Hide button
 * is on screen above the bottom safe area, tap it, and check the section is closed with its header
 * on screen below the sticky nav/dock. Same for a lever Definition. Then put Forward case 10001 inside
 * the band and check the breathing glow and ring (animated, and static under reduced motion).
 * Usage: HIDE_DEFS_URL=http://127.0.0.1:8765/smirkhtml-optionsgraph node scripts/hide-defs-mobile.mjs
 */
import { webkit } from "playwright";

const base = process.env.HIDE_DEFS_URL || "http://127.0.0.1:8080";
const shots = process.env.HIDE_DEFS_SHOTS || "/workspace";
const PAGES = ["/", "/price", "/delta", "/iv", "/smile", "/greeks"];
const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); console.log(cond ? "ok  " : "FAIL", msg); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await webkit.launch();
async function ctx(reduced = false) {
  return browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: reduced ? "reduce" : "no-preference" });
}

async function headerState(page, sel) {
  return page.evaluate((s) => {
    const d = document.querySelector(s);
    const sum = d.querySelector(":scope > summary");
    const r = sum.getBoundingClientRect();
    const nav = document.querySelector("[data-testid=app-nav]").getBoundingClientRect().bottom;
    return { open: d.open, top: r.top, bottom: r.bottom, nav, h: window.innerHeight };
  }, sel);
}

for (const path of PAGES) {
  const c = await ctx();
  const page = await c.newPage();
  await page.goto(base + path, { waitUntil: "networkidle" });
  await wait(800);
  const sel = '[data-testid="definitions"]';
  ok(await page.locator(sel).evaluate((d) => d.open), `${path} definitions open by default`);
  // Scroll to the middle of the open section.
  await page.evaluate((s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top + r.height / 2 - window.innerHeight / 2, behavior: "instant" });
  }, sel);
  await wait(300);
  const bar = await page.getByTestId("definitions-hide").boundingBox();
  ok(bar && bar.y >= 0 && bar.y + bar.height <= 874 - 4, `${path} sticky Hide on screen mid-section (y=${bar && Math.round(bar.y)})`);
  if (path === "/delta") await page.screenshot({ path: `${shots}/defs-hide-sticky-402.png` });
  await page.getByTestId("definitions-hide").tap();
  await wait(400);
  const st = await headerState(page, sel);
  ok(!st.open && st.top >= st.nav - 2 && st.bottom <= st.h, `${path} closed, header in view (top ${Math.round(st.top)}, nav ${Math.round(st.nav)})`);
  if (path === "/delta") await page.screenshot({ path: `${shots}/defs-hidden-header-402.png` });
  // Lever definition under the first enabled slider.
  const lever = page.locator('details[data-testid^="definition-"]').first();
  if (await lever.count()) {
    await lever.locator("summary").scrollIntoViewIfNeeded();
    await lever.locator("summary").tap();
    await wait(300);
    const hide = lever.locator('[data-testid$="-hide"]');
    await hide.scrollIntoViewIfNeeded();
    await hide.tap();
    await wait(300);
    const open = await lever.evaluate((d) => d.open);
    const r = await lever.locator("summary").boundingBox();
    ok(!open && r && r.y > 0 && r.y + r.height <= 874, `${path} lever definition hides, its header stays in view`);
  }
  await c.close();
}

async function forwardInside(reduced) {
  const c = await ctx(reduced);
  const page = await c.newPage();
  await page.goto(base + "/?case=10001", { waitUntil: "networkidle" });
  await wait(800);
  await page.evaluate(() => {
    // Case 10001 is an L1 "open" case: only days moves; the live target sits at 47 days.
    const el = document.querySelector('input[type=range][aria-label^="Days"]');
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    set.call(el, "47"); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await wait(1200);
  const info = await page.evaluate(() => {
    const ring = document.querySelector(".inside-ring");
    const glow = document.querySelector(".inside-breathe, .chart-lit");
    const anim = (el) => (el ? getComputedStyle(el).animationName : null);
    // The breathing glow runs on the host's ::after overlay (it fades out slowly on leaving the band).
    const glowAnim = glow ? getComputedStyle(glow, "::after").animationName : null;
    return { ring: Boolean(ring), glow: Boolean(glow), ringAnim: anim(ring), glowAnim };
  });
  await page.evaluate(() => { const d = document.querySelector("[data-testid=chart-dock]"); window.scrollTo({ top: d.getBoundingClientRect().top + scrollY - 200, behavior: "instant" }); });
  await wait(400);
  await page.screenshot({ path: `${shots}/forward-inside-glow-webkit${reduced ? "-reduced" : ""}-402.png` });
  await c.close();
  return info;
}
const live = await forwardInside(false);
ok(live.ring && live.glow && live.glowAnim && live.glowAnim !== "none", `glow + ring breathe in WebKit ${JSON.stringify(live)}`);
const still = await forwardInside(true);
ok(still.ring && still.glow && (still.glowAnim === "none" || !still.glowAnim), `reduced motion: glow static ${JSON.stringify(still)}`);

await browser.close();
if (fails.length) { console.error(`${fails.length} failed`); process.exit(1); }
console.log("all ok");
