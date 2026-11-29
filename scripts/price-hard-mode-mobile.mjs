#!/usr/bin/env node
/**
 * WebKit iPhone (402×874) run of Price hard mode on case 50004 (L5): budget line, a twist after move 1
 * (vol locked), landing with spot, the ghost run, then Retry and one clock tick of time decay.
 * Usage: PRICE_HARD_URL=http://127.0.0.1:8080 node scripts/price-hard-mode-mobile.mjs
 */
import { webkit } from "playwright";

const base = process.env.PRICE_HARD_URL || "http://127.0.0.1:8080";
const shots = process.env.PRICE_HARD_SHOTS || "/workspace";
const fails = [];
const ok = (c, m) => {
  if (!c) fails.push(m);
  console.log(c ? "ok  " : "FAIL", m);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await webkit.launch();
const ctx = await browser.newContext({
  viewport: { width: 402, height: 874 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

async function setSlider(index, value) {
  await page.evaluate(
    ([i, v]) => {
      const el = document.querySelectorAll("input[type=range]")[i];
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      set.call(el, String(v));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    },
    [index, value],
  );
}
async function scrollTo(testId, off) {
  await page.evaluate(
    ([id, o]) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (el)
        window.scrollTo({
          top: el.getBoundingClientRect().top + window.scrollY - o,
          behavior: "instant",
        });
    },
    [testId, off],
  );
  await wait(300);
}
const text = (id) =>
  page
    .getByTestId(id)
    .innerText()
    .catch(() => "");

await page.goto(`${base}/price?case=50004`, { waitUntil: "networkidle" });
await wait(800);
const labels = await page.evaluate(() =>
  [...document.querySelectorAll("input[type=range]")].map((e) => e.getAttribute("aria-label")),
);
console.log("sliders:", labels.join(" | "));
await page.getByTestId("hard-mode-toggle").tap();
await page.getByTestId("hard-status").waitFor({ timeout: 15000 });
ok((await text("hard-mode-line")).includes("Optional"), "one-line description under the toggle");
ok(await page.getByTestId("hard-explainer").evaluate((d) => d.open), "explainer open the first time");
const explain = await text("hard-explainer");
for (const want of ["Move budget", "gives you 4 moves", "0.7 s", "Retry", "Twist", "never makes the case impossible", "every 12 s", "stops at 59 days (60% of the start)", "Type mode", "Slide mode only", "Ghost run"]) {
  ok(explain.includes(want), `explainer says “${want}”`);
}
await scrollTo("hard-explainer", 70);
await page.screenshot({ path: `${shots}/price-hard-explainer-402.png` });
// Collapse, reload, turn hard mode on again: stays collapsed.
await page.locator('[data-testid="hard-explainer"] summary').tap();
await wait(300);
await page.reload({ waitUntil: "networkidle" });
await wait(800);
await page.getByTestId("hard-mode-toggle").tap();
await page.getByTestId("hard-status").waitFor({ timeout: 15000 });
await wait(300);
ok(!(await page.getByTestId("hard-explainer").evaluate((d) => d.open)), "explainer remembers collapsed (localStorage)");
await scrollTo("hard-mode", 70);
await page.screenshot({ path: `${shots}/price-hard-explainer-collapsed-402.png` });
ok(/Moves left 4 of 4/.test(await text("hard-budget")), `budget line: ${await text("hard-status")}`);
ok((await text("hard-clock")).includes("Days left 97"), "clock shows the start tenor");
await scrollTo("chart-dock", 70);
await page.screenshot({ path: `${shots}/price-hard-budget-402.png` });

// Move 1: vol → 15. The twist locks vol (seeded twist after move 1 on this case).
await setSlider(2, 15);
await wait(1100);
ok(/Moves left 3 of 4/.test(await text("hard-budget")), "one committed move counted");
ok((await text("hard-twist")).includes("locked"), `twist: ${await text("hard-twist")}`);
ok(/Why: the story fixed .*implied vol, the lever you just used/.test(await text("hard-twist")), "twist says why and which lever");
ok(await page.locator("input[type=range]").nth(2).isDisabled(), "twist disabled the vol slider");
await scrollTo("hard-panel", 330);
await page.screenshot({ path: `${shots}/price-hard-twist-402.png` });

// Land it with spot.
await setSlider(1, 200);
await wait(1100);
ok(await page.getByTestId("hard-solved").isVisible(), "solved with another lever");
ok(await page.getByTestId("hard-ghost").isVisible(), "ghost run drawn");
await scrollTo("hard-panel", 330);
await wait(2000);
await page.screenshot({ path: `${shots}/price-hard-ghost-402.png` });

// Retry, one move, then one clock tick.
await page.getByTestId("hard-retry").tap();
await wait(600);
ok(/Moves left 4 of 4/.test(await text("hard-budget")), "retry resets the budget");
await setSlider(4, 6);
await wait(13500);
const clock = await text("hard-clock");
ok(clock.includes("Days left 96"), `time decay took a day: ${clock}`);
await scrollTo("chart-dock", 70);
await page.screenshot({ path: `${shots}/price-hard-decay-402.png` });
ok(errors.length === 0, `no page errors ${errors.join(" ")}`);
await browser.close();
if (fails.length) {
  console.error(`${fails.length} failed`);
  process.exit(1);
}
console.log("all ok");
