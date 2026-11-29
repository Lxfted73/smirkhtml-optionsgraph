#!/usr/bin/env node
/**
 * WebKit iPhone (402×874): the inside glow fades out slowly on leaving the band, resumes smoothly when
 * re-entering mid-fade, and fades fast under reduced motion. Forward case 10001 (days only; target 47d).
 * CaseMark and ChartDock are the shared hosts on every case page, so one page covers the CSS.
 * Usage: GLOW_FADE_URL=http://127.0.0.1:8080 node scripts/glow-fade-mobile.mjs
 */
import { webkit } from "playwright";

const base = process.env.GLOW_FADE_URL || "http://127.0.0.1:8080";
const shots = process.env.GLOW_FADE_SHOTS || "/workspace";
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? "ok  " : "FAIL", m); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(reduced) {
  const browser = await webkit.launch();
  const ctx = await browser.newContext({
    viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  const page = await ctx.newPage();
  await page.goto(`${base}/?case=10001`, { waitUntil: "networkidle" });
  await wait(800);
  const days = (v) => page.evaluate((v) => {
    const el = document.querySelector('input[type=range][aria-label^="Days"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, v);
  const glow = () => page.evaluate(() => {
    const dock = document.querySelector('[data-testid="chart-dock"]');
    const card = document.querySelector('[data-testid="case-number"]').closest("section");
    return { dock: Number(getComputedStyle(dock, "::after").opacity), card: Number(getComputedStyle(card, "::after").opacity) };
  });
  const tag = reduced ? "reduced" : "motion";
  await days(47);
  await wait(1200);
  const inside = await glow();
  ok(inside.dock > 0.95 && inside.card > 0.95, `${tag}: glow on inside ${JSON.stringify(inside)}`);
  await days(84);
  await wait(reduced ? 400 : 450);
  const mid = await glow();
  if (reduced) {
    ok(mid.dock < 0.05 && mid.card < 0.05, `reduced: short fade, gone by 400ms ${JSON.stringify(mid)}`);
  } else {
    ok(mid.dock > 0.05 && mid.dock < 0.95 && mid.card > 0.05, `motion: still fading 450ms after leaving ${JSON.stringify(mid)}`);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: `${shots}/glow-fade-mid-402.png` });
    // Re-enter mid-fade: opacity climbs from where it was, never dropping to 0.
    await days(47);
    const samples = [];
    for (let i = 0; i < 6; i++) { samples.push((await glow()).dock); await wait(90); }
    ok(samples[0] > 0.05 && samples.every((v, i) => i === 0 || v >= samples[i - 1] - 0.02) && samples.at(-1) > 0.9,
      `motion: re-entering mid-fade resumes smoothly ${samples.map((v) => v.toFixed(2)).join(" ")}`);
    await days(84);
    await wait(2300);
    const gone = await glow();
    ok(gone.dock < 0.05 && gone.card < 0.05, `motion: faded out by ~2.3s ${JSON.stringify(gone)}`);
    await page.screenshot({ path: `${shots}/glow-fade-out-402.png` });
  }
  await browser.close();
}

await run(false);
await run(true);
if (fails.length) { console.error(`${fails.length} failed`); process.exit(1); }
console.log("all ok");
