#!/usr/bin/env node
/**
 * WebKit iPhone (402×874, isMobile, hasTouch) taps for Probe-page snap chips
 * and the snap toggle. Usage:
 *   PROBE_SNAP_URL=http://127.0.0.1:8080/probe node scripts/probe-snap-mobile.mjs
 */
import { mkdirSync } from "node:fs";
import { webkit } from "playwright";

const url = process.env.PROBE_SNAP_URL || "http://127.0.0.1:8080/probe";
const shotDir = process.env.PROBE_SNAP_SHOTS || "/workspace/smirkgrokhtml-shots";
mkdirSync(shotDir, { recursive: true });

function pad(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Scroll so the target sits under the sticky nav (and under the chart dock if it is not inside it). */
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

/** Touch-tap at the element's viewport box so Playwright's auto-scroll cannot fight the sticky dock. */
async function tapVisible(page, locator) {
  // Probe's chips sit in one horizontally scrollable row on phones (as on Delta): swipe the row, not the page.
  await locator.evaluate((el) => {
    const row = el.parentElement;
    if (row && row.scrollWidth > row.clientWidth) {
      row.scrollLeft += el.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - el.clientWidth) / 2;
    }
  });
  await pad(100);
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
  await page.getByTestId("probe-snap-bar").waitFor({ state: "attached", timeout: 20000 });
  await pad(400);
  await reveal(page, "probe-snap-bar");

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    failures.push(`horizontal overflow: scrollWidth ${overflow.scrollWidth} > ${overflow.clientWidth}`);
  }

  const chip25 = page.getByTestId("probe-snap-chip-call-25");
  if (await chip25.isDisabled()) {
    failures.push("25Δ chip was disabled on the default case (expected on-chart)");
  } else {
    await tapVisible(page, chip25);
    await pad(250);
    const status = (await page.getByTestId("probe-snap-status").innerText()).trim();
    const readout = (await page.getByTestId("probe-probe-readout").innerText()).trim();
    if (!status.includes("Snapped to 25Δ")) failures.push(`after 25Δ chip, status was: ${status}`);
    if (!/\d(?:\.\d+)?% of F/.test(readout)) failures.push(`after 25Δ chip, readout was: ${readout}`);
    await page.screenshot({ path: `${shotDir}/probe-snap-25d.png`, fullPage: false });
  }

  const chipAtm = page.getByTestId("probe-snap-chip-atm");
  if (await chipAtm.isDisabled()) {
    failures.push("ATM chip was disabled");
  } else {
    await tapVisible(page, chipAtm);
    await pad(250);
    const status = (await page.getByTestId("probe-snap-status").innerText()).trim();
    const readout = (await page.getByTestId("probe-probe-readout").innerText()).trim();
    if (!status.includes("Snapped to ATM")) failures.push(`after ATM chip, status was: ${status}`);
    if (!readout.includes("100.0% of F") && !readout.includes("100% of F")) {
      failures.push(`after ATM chip, readout was: ${readout}`);
    }
    await page.screenshot({ path: `${shotDir}/probe-snap-atm.png`, fullPage: false });
  }

  const toggle = page.getByTestId("probe-snap-toggle");
  await tapVisible(page, toggle);
  await pad(200);
  const toggleText = (await toggle.innerText()).trim();
  if (toggleText !== "Snap off") failures.push(`toggle after tap was: ${toggleText}`);

  await reveal(page, "probe-probe-slider");
  const typeValue = page.getByRole("button", { name: "Type Read at strike (doesn't change the curve) value" });
  await tapVisible(page, typeValue);
  await pad(150);
  const valueBox = page.getByLabel("Read at strike (doesn't change the curve) value");
  await valueBox.fill("108");
  await valueBox.blur();
  await pad(250);
  const freeStatus = (await page.getByTestId("probe-snap-status").innerText()).trim();
  const freeReadout = (await page.getByTestId("probe-probe-readout").innerText()).trim();
  if (!freeStatus.toLowerCase().includes("free selection")) failures.push(`snap-off status was: ${freeStatus}`);
  if (freeReadout.includes("snapped to") || (!freeReadout.includes("108.0% of F") && !freeReadout.includes("108% of F"))) {
    failures.push(`snap-off readout was: ${freeReadout}`);
  }
  await page.screenshot({ path: `${shotDir}/probe-snap-off.png`, fullPage: false });

  // 180-day LEAP: spot delta on the Delta row no longer matches the 25Δ forward-delta tick.
  // With a case on, presets sit in a closed "Examples" disclosure below the levers: open it first.
  const examples = page.getByTestId("case-examples");
  if ((await examples.count()) && !(await examples.evaluate((d) => d.open))) {
    await reveal(page, "case-examples");
    await tapVisible(page, examples.locator("summary"));
    await pad(250);
  }
  await reveal(page, "probe-presets");
  const leap = page.getByTestId("probe-preset-leap-180");
  if (await leap.count()) {
    await tapVisible(page, leap);
    await pad(300);
    await reveal(page, "probe-snap-bar");
    const toggleOn = page.getByTestId("probe-snap-toggle");
    if ((await toggleOn.innerText()).trim() === "Snap off") {
      await tapVisible(page, toggleOn);
      await pad(200);
    }
    const leap25 = page.getByTestId("probe-snap-chip-call-25");
    if (await leap25.isDisabled()) {
      failures.push("25Δ chip was disabled on the 180-day LEAP preset");
    } else {
      await tapVisible(page, leap25);
      await pad(250);
      const note = page.getByTestId("probe-spot-delta-note");
      if (!(await note.isVisible())) failures.push("spot-delta note missing after 25Δ on 180-day LEAP");
      else {
        const text = (await note.innerText()).trim();
        if (!text.includes("spot delta") || !text.includes("forward delta")) {
          failures.push(`spot-delta note was: ${text}`);
        }
      }
      await page.screenshot({ path: `${shotDir}/probe-snap-spot-delta.png`, fullPage: false });
    }
  } else {
    failures.push("180-day LEAP preset chip missing");
  }
} catch (err) {
  failures.push(String(err && err.stack ? err.stack : err));
  await page.screenshot({ path: `${shotDir}/probe-snap-error.png`, fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

if (failures.length) {
  console.error("probe-snap mobile checks failed:");
  for (const line of failures) console.error("- " + line);
  process.exit(1);
}
console.log("probe-snap mobile checks passed");
console.log(
  "shots: " +
    shotDir +
    "/probe-snap-25d.png, probe-snap-atm.png, probe-snap-off.png, probe-snap-spot-delta.png",
);
