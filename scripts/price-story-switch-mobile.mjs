#!/usr/bin/env node
/**
 * WebKit iPhone (402×874): the Price story picker sits above the case card, and switching it rewrites
 * the case card story, task line, lever names and Type-mode held list in place (no reload).
 * Usage: PRICE_STORY_URL=http://127.0.0.1:8080 node scripts/price-story-switch-mobile.mjs
 */
import { webkit } from "playwright";

const base = process.env.PRICE_STORY_URL || "http://127.0.0.1:8080";
const shots = process.env.PRICE_STORY_SHOTS || "/workspace";
const caseId = process.env.PRICE_STORY_CASE || "30008";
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
let loads = 0;
page.on("load", () => {
  loads += 1;
});
await page.goto(`${base}/price?case=${caseId}`, { waitUntil: "networkidle" });
await wait(800);

const order = await page.evaluate(() => {
  const story = document.querySelector('[data-testid="price-story"]');
  const card = document.querySelector('[data-testid="case-number"]');
  return story && card
    ? story.getBoundingClientRect().top < card.getBoundingClientRect().top
    : null;
});
ok(order === true, "story picker sits above the case card");

const snap = () =>
  page.evaluate(() => ({
    scenario: document.querySelector('[data-testid="case-scenario"]')?.textContent ?? "",
    task: document.querySelector('[data-testid="case-task"]')?.textContent ?? "",
    levers: [...document.querySelectorAll("input[type=range]")]
      .map((e) => e.getAttribute("aria-label"))
      .join(" | "),
    tale: document.querySelector('[data-testid="price-story"]')?.textContent ?? "",
  }));
async function shot(name) {
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="price-story"]');
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - 60,
      behavior: "instant",
    });
  });
  await wait(300);
  await page.screenshot({ path: `${shots}/${name}` });
}

await page.evaluate(() => {
  window.__noReload = true;
});
await page.getByTestId("price-story-select").selectOption("stock");
await wait(400);
const before = await snap();
await shot("price-story-before-402.png");
await page.getByTestId("price-story-select").selectOption("farmer");
await wait(400);
const after = await snap();
await shot("price-story-after-402.png");
console.log("before:", before.scenario.slice(0, 90), "|", before.levers);
console.log("after: ", after.scenario.slice(0, 90), "|", after.levers);
ok(before.scenario && before.scenario !== after.scenario, "case card story text changed");
ok(before.task !== after.task, `task line changed (${after.task.slice(0, 80)})`);
ok(before.levers !== after.levers, "lever names changed");
ok(before.tale !== after.tale, "story text changed");
ok((await page.evaluate(() => window.__noReload === true)) && loads === 1, "no reload");

await page.getByRole("tab", { name: "Type" }).tap();
await wait(400);
const heldFarmer = await page
  .getByTestId("type-held")
  .innerText()
  .catch(() => "");
await page.getByTestId("price-story-select").selectOption("stock");
await wait(400);
const heldStock = await page
  .getByTestId("type-held")
  .innerText()
  .catch(() => "");
console.log("held farmer:", heldFarmer, "| stock:", heldStock);
ok(heldFarmer && heldStock && heldFarmer !== heldStock, "Type-mode held list follows the story");
await browser.close();
if (fails.length) {
  console.error(`${fails.length} failed`);
  process.exit(1);
}
console.log("all ok");
