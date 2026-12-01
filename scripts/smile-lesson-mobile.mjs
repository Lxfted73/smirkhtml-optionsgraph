#!/usr/bin/env node
/**
 * WebKit iPhone (402×874) shots of the Smile lesson: L1 reading the curve, L5 sentiment,
 * stacked curves, target/you markers and the pinned distance line.
 * Usage: SMILE_LESSON_URL=http://127.0.0.1:8080 node scripts/smile-lesson-mobile.mjs
 */
import { webkit } from "playwright";

const base = process.env.SMILE_LESSON_URL || "http://127.0.0.1:8080";
const shots = process.env.SMILE_LESSON_SHOTS || "/workspace";
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? "ok  " : "FAIL", m); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await webkit.launch();
const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();

async function go(path) {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await wait(900);
}
async function scrollTo(testId, off) {
  await page.evaluate(([id, o]) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - o, behavior: "instant" });
  }, [testId, off]);
  await wait(300);
}

await go("/smile?case=10008");
const stage1 = await page.getByTestId("smile-stage").innerText();
ok(/Level 1/.test(stage1) && /Reading the curve/.test(stage1), `L1 stage: ${stage1}`);
const why1 = await page.locator('[data-testid="case-number"]').locator("xpath=ancestor::section").innerText();
ok(/Why this goal/.test(why1) && /ATM vol/.test(why1) && /percent/.test(why1), "L1 names why and the tracked value");
ok(await page.getByTestId("smile-progress-atm").isVisible(), "L1 distance line in the dock");
const line1 = await page.getByTestId("smile-progress-atm").innerText();
ok(/now .+ → target .+/.test(line1), `L1 progress: ${line1}`);
ok(await page.getByTestId("smile-stack-legend").innerText().then((t) => t.includes("Target") && t.includes("Yours")), "L1 legend");
ok((await page.getByTestId("smile-goal-target").count()) > 0, "L1 target marker");
ok((await page.getByTestId("smile-goal-you").count()) > 0, "L1 you marker");
await page.evaluate(() => {
  const el = document.querySelector('[data-testid="case-number"]')?.closest("section");
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 60, behavior: "instant" });
});
await wait(300);
await page.screenshot({ path: `${shots}/smile-l1-read-402.png` });
await page.getByRole("slider", { name: "ATM level (σATM)" }).evaluate((el) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  set.call(el, "31");
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
});
await wait(400);
await scrollTo("smile-progress", 70);
await page.screenshot({ path: `${shots}/smile-l1-markers-402.png` });

await go("/smile?case=20008");
const stage2 = await page.getByTestId("smile-stage").innerText();
ok(/Reading the curve/.test(stage2), `L2 stage: ${stage2}`);
const line2 = await page.getByTestId("smile-progress-putVol").innerText();
ok(/25Δ put vol/.test(line2), `L2 tracks put vol: ${line2}`);
await scrollTo("smile-progress", 70);
await page.screenshot({ path: `${shots}/smile-l2-putvol-402.png` });

await go("/smile?case=50008");
const stage5 = await page.getByTestId("smile-stage").innerText();
ok(/Level 5/.test(stage5) && /sentiment/.test(stage5), `L5 stage: ${stage5}`);
ok(await page.getByTestId("smile-progress-rr").isVisible(), "L5 RR distance line");
ok(await page.getByTestId("smile-progress-bf").isVisible(), "L5 butterfly distance line");
ok(await page.getByTestId("smile-stack-legend").innerText().then((t) => t.includes("Calm")), "L5 stacks a calm reference");
await scrollTo("smile-progress", 70);
await page.screenshot({ path: `${shots}/smile-l5-sentiment-402.png` });
await scrollTo("smile-stack-legend", 200);
// Move a free lever one step and check the line updates.
const before = await page.getByTestId("smile-progress-atm").innerText();
await page.getByRole("slider", { name: "ATM level (σATM)" }).evaluate((el) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  set.call(el, String(Number(el.value) + 0.5));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
});
await wait(400);
const after = await page.getByTestId("smile-progress-atm").innerText();
ok(before !== after, `distance line updates after a lever step (${before} → ${after})`);
await page.screenshot({ path: `${shots}/smile-l5-distance-402.png` });

await browser.close();
if (fails.length) { console.error(`${fails.length} failed`); process.exit(1); }
console.log("all ok");
