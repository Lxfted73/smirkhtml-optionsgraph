#!/usr/bin/env node
/**
 * WebKit iPhone 17-sized (402×874, isMobile, hasTouch) checks for the Greeks cases and the Book page.
 *   BASE_URL=http://127.0.0.1:8080 node scripts/greeks-book-mobile.mjs
 * Screenshots go to SHOTS (default /workspace).
 */
import { webkit } from "playwright";

const base = (process.env.BASE_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
const shots = process.env.SHOTS || "/workspace";
const failures = [];
const pad = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await webkit.launch();
const context = await browser.newContext({
  viewport: { width: 402, height: 874 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
page.on("pageerror", (e) => failures.push(`page error: ${e.message}`));

async function noOverflow(label) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (wide > 1) failures.push(`${label}: page is ${wide}px wider than the screen`);
}

try {
  // Old Probe links land on Greeks.
  await page.goto(`${base}/probe#deeper-notes`, { waitUntil: "networkidle" });
  await pad(600);
  if (!/\/greeks/.test(page.url())) failures.push(`/probe did not redirect: ${page.url()}`);
  if (!/#deeper-notes/.test(page.url()))
    failures.push(`/probe redirect lost the hash: ${page.url()}`);

  // Greeks L5 case: two rows, nav ends Greeks, Strategies, Book.
  await page.goto(`${base}/greeks?case=55555`, { waitUntil: "networkidle" });
  await page.getByTestId("case-number").waitFor({ timeout: 20000 });
  await pad(500);
  const nav = await page.getByTestId("app-nav").innerText();
  if (!/Greeks\s+Strategies\s+Book\s*$/.test(nav.trim()))
    failures.push(`nav order: ${nav.replace(/\s+/g, " ")}`);
  if (/Probe/.test(nav)) failures.push("nav still says Probe");
  const title = await page.locator("h1").innerText();
  if (title.trim() !== "Greeks") failures.push(`Greeks title: ${title}`);
  if ((await page.getByTestId("case-number").innerText()).trim() !== "55555")
    failures.push("Greeks ?case= not applied");
  if (await page.getByTestId("inside-mark").count()) failures.push("Greeks case starts inside");
  await noOverflow("greeks");
  await page.screenshot({ path: `${shots}/greeks-case-402.png` });
  await page.evaluate(() => window.scrollTo(0, 520));
  await pad(300);
  await page.screenshot({ path: `${shots}/greeks-levers-402.png` });

  // Greeks Type mode shows the held list.
  await page.goto(`${base}/greeks?case=30999&mode=type`, { waitUntil: "networkidle" });
  await page.getByTestId("type-held").waitFor({ timeout: 20000 });
  const heldText = await page.getByTestId("type-held").innerText();
  if (!/Spot/.test(heldText) || !/β/.test(heldText)) failures.push(`Greeks held list: ${heldText}`);

  // Greeks L1 (10003 asks for a call delta; K/F 106% is on the slider grid and inside the band).
  await page.goto(`${base}/greeks?case=10003&mode=type`, { waitUntil: "networkidle" });
  await page.getByLabel("K/F %").waitFor({ timeout: 20000 });
  await page.getByLabel("K/F %").fill("106");
  await page.getByRole("button", { name: "Submit" }).tap();
  await pad(300);
  if (!(await page.getByTestId("inside-mark").count()))
    failures.push("Greeks 10003: K/F 106% not inside");

  // Book: hedge case, slide answer, Check, then inside with the exact answer (452 shares on 10003).
  await page.goto(`${base}/book?case=10003`, { waitUntil: "networkidle" });
  await page.getByTestId("book-answer").waitFor({ timeout: 20000 });
  await pad(400);
  if (!(await page.getByTestId("case-band-hidden").count()))
    failures.push("Book band is not hidden before inside");
  await noOverflow("book hedge");
  await page.screenshot({ path: `${shots}/book-hedge-402.png` });
  await page.getByRole("tab", { name: "Type" }).tap();
  await page.getByLabel("Your answer, shares").fill("300");
  await page.getByRole("button", { name: "Submit" }).tap();
  await pad(200);
  const miss = await page.locator("form p.text-sm").first().innerText();
  if (!/Too low/.test(miss)) failures.push(`Book typed miss: ${miss}`);
  await page.getByLabel("Your answer, shares").fill("452");
  await page.getByRole("button", { name: "Submit" }).tap();
  await page
    .getByTestId("book-reveal")
    .waitFor({ timeout: 5000 })
    .catch(() => failures.push("Book reveal missing after inside"));
  if (!(await page.getByTestId("inside-mark").count()))
    failures.push("Book not inside at 452 shares");
  await page.evaluate(() => window.scrollTo(0, 0));
  await pad(300);
  await page.screenshot({ path: `${shots}/book-hedge-inside-402.png` });

  // Book: negative answer typed with a typographic minus (event vega loses money).
  await page.goto(`${base}/book?case=20412&mode=type`, { waitUntil: "networkidle" });
  await page.getByLabel("Your answer, $").waitFor({ timeout: 20000 });
  await page.getByLabel("Your answer, $").fill("−1215");
  await page.getByRole("button", { name: "Submit" }).tap();
  await pad(300);
  if (!(await page.getByTestId("inside-mark").count()))
    failures.push("Book event vega: −1215 not read as negative/inside");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${shots}/book-event-vega-402.png` });

  // Book: vega limit with the L5 delta row.
  await page.goto(`${base}/book?case=50001`, { waitUntil: "networkidle" });
  await page.getByTestId("book-levers").waitFor({ timeout: 20000 });
  await pad(400);
  await noOverflow("book vega limit");
  await page.screenshot({ path: `${shots}/book-vega-limit-402.png` });

  // Book: P&L explain and rebalance render.
  for (const [id, name] of [
    [41235, "pnl"],
    [55556, "rebalance"],
  ]) {
    await page.goto(`${base}/book?case=${id}`, { waitUntil: "networkidle" });
    await page.getByTestId("book-answer").waitFor({ timeout: 20000 });
    await pad(300);
    await noOverflow(`book ${name}`);
    await page.screenshot({ path: `${shots}/book-${name}-402.png` });
  }

  // Definitions collapse with the sticky Hide bar on Book.
  await page.evaluate(() => document.getElementById("definitions")?.scrollIntoView());
  await pad(300);
  await page.screenshot({ path: `${shots}/book-defs-402.png` });
} catch (e) {
  failures.push(String(e));
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("greeks/book mobile checks failed:\n- " + failures.join("\n- "));
  process.exit(1);
}
console.log(`greeks/book mobile checks passed; screenshots in ${shots}`);
