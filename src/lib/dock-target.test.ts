import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dockLineText, dockPart, greeksDockParts, GREEK_SHORT } from "./dock-target.ts";
import { greeksCase } from "./greeks-cases.ts";

const fmt = (v: number) => v.toFixed(2);

test("dock part: band, live value and which way to move", () => {
  assert.deepEqual(dockPart({ name: "Vega", value: 0.5, low: 1, high: 2, format: fmt }), {
    name: "Vega",
    band: "1.00…2.00",
    now: "0.50",
    state: "up",
  });
  assert.equal(dockPart({ name: "V", value: 3, low: 1, high: 2, format: fmt }).state, "down");
  assert.equal(dockPart({ name: "V", value: 1.5, low: 1, high: 2, format: fmt }).state, "in");
  assert.equal(dockPart({ name: "V", value: null, low: 1, high: 2, format: fmt }).now, "—");
});

test("hidden bands never show the band or a direction", () => {
  const hidden = dockPart({
    name: "Shares",
    value: 40,
    low: 10,
    high: 20,
    format: fmt,
    hideBand: true,
  });
  assert.equal(hidden.band, null);
  assert.equal(hidden.state, "none");
  assert.equal(
    dockPart({
      name: "S",
      value: 15,
      low: 10,
      high: 20,
      format: fmt,
      hideBand: true,
      checkedInside: true,
    }).state,
    "in",
  );
  const text = dockLineText([hidden]);
  assert.match(text, /band hidden/);
  assert.doesNotMatch(text, /10\.00|20\.00|move it/);
});

test("Greeks: one part per target, two at L5, short names", () => {
  const l1 = greeksCase(11234);
  const l5 = greeksCase(51234);
  assert.equal(greeksDockParts(l1.rows, () => 0).length, 1);
  const parts = greeksDockParts(l5.rows, () => 0);
  assert.equal(parts.length, 2);
  assert.deepEqual(
    parts.map((p) => p.name),
    l5.rows.map((r) => GREEK_SHORT[r.metric]),
  );
  for (const p of parts) assert.ok(p.band && p.band.includes("…"));
  assert.match(dockLineText(parts), /^Target: .+; .+/);
});

test("Greeks and Book pin the target in the chart dock", () => {
  const greeks = readFileSync(new URL("../routes/greeks.tsx", import.meta.url), "utf8");
  const dock = greeks.slice(greeks.indexOf("<ChartDock"), greeks.indexOf("</ChartDock>"));
  assert.match(dock, /<DockTarget/);
  const book = readFileSync(new URL("../routes/book.tsx", import.meta.url), "utf8");
  const bdock = book.slice(book.indexOf("<ChartDock"), book.indexOf("</ChartDock>"));
  assert.match(bdock, /<DockTarget/);
  assert.match(bdock, /hideBand/);
});
