import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { forwardPrice, greeksAt, smileVol } from "./black76.ts";
import { CASE_LEVELS, CASE_MAX, CASE_MIN, levelOfCase } from "./case-number.ts";
import {
  GREEKS_FREE,
  GREEKS_HELD,
  GREEKS_LEVER_TRAVEL,
  GREEKS_TOLERANCE,
  greekAt,
  greeksCase,
  greeksInside,
  greeksStart,
  greeksTaskLine,
  greeksTypeSteps,
  type GreeksLevers,
} from "./greeks-cases.ts";

const KEY = { strike: "probePct", days: "days", vol: "atmPct", slope: "slope" } as const;

function onGrid(levers: GreeksLevers): boolean {
  return (Object.keys(KEY) as (keyof typeof KEY)[]).every((lever) => {
    const { range, step } = GREEKS_LEVER_TRAVEL[lever];
    const v = levers[KEY[lever]];
    const n = (v - range.min) / step;
    return v >= range.min - 1e-9 && v <= range.max + 1e-9 && Math.abs(n - Math.round(n)) < 1e-6;
  });
}

describe("Greeks cases", () => {
  it("greekAt matches the readout's own math (greeksAt at σ(K) off the smile)", () => {
    const lv = { probePct: 95, days: 60, atmPct: 25, slope: -0.4 };
    const h = GREEKS_HELD;
    const t = 60 / 365;
    const F = forwardPrice(h.spot, h.ratePct / 100, h.divPct / 100, t);
    const K = 0.95 * F;
    const vol = smileVol(Math.log(K / F), 0.25, -0.4, h.convexity);
    const g = greeksAt(h.spot, K, t, h.ratePct / 100, h.divPct / 100, vol);
    assert.equal(greekAt("gamma", lv), g.gamma);
    assert.equal(greekAt("vega", lv), g.vega);
    assert.equal(greekAt("putDelta", lv), g.putDelta);
  });

  it("frees one more lever each level up to L4; L5 adds a second Greek row instead", () => {
    for (const level of CASE_LEVELS) {
      const prev = level > 1 ? GREEKS_FREE[(level - 1) as 1 | 2 | 3 | 4] : [];
      for (const l of prev) assert.ok(GREEKS_FREE[level].includes(l), `L${level} keeps ${l}`);
    }
    assert.deepEqual(GREEKS_FREE[1].length, 1);
    assert.deepEqual(GREEKS_FREE[4].length, 4);
    assert.equal(greeksCase(51234).rows.length, 2);
    assert.equal(greeksCase(41234).rows.length, 1);
  });

  it("bands tighten with level", () => {
    for (const level of [2, 3, 4, 5] as const) {
      const a = GREEKS_TOLERANCE[(level - 1) as 1 | 2 | 3 | 4];
      const b = GREEKS_TOLERANCE[level];
      assert.ok(b.delta < a.delta && b.share < a.share, `L${level}`);
    }
  });

  it("is deterministic per number", () => {
    assert.deepEqual(greeksCase(33186), greeksCase(33186));
    assert.deepEqual(greeksStart(33186), greeksStart(33186));
  });

  it("sweep: every case 10000–59999 is winnable on the slider stops and in Type, and starts outside", () => {
    const bad: string[] = [];
    for (let id = CASE_MIN; id <= CASE_MAX; id++) {
      const c = greeksCase(id);
      if (c.level !== levelOfCase(id)) bad.push(`${id} level`);
      // Witness: a slider state on each lever's own step grid inside case travel (Type accepts it too).
      if (!onGrid(c.witness) || !greeksInside(c, c.witness)) bad.push(`${id} witness`);
      for (const lever of ["strike", "days", "vol", "slope"] as const) {
        if (!c.free.includes(lever) && c.witness[KEY[lever]] !== GREEKS_HELD[KEY[lever]])
          bad.push(`${id} held ${lever}`);
      }
      const start = greeksStart(id);
      if (!onGrid(start) || greeksInside(c, start)) bad.push(`${id} start`);
      for (const row of c.rows) if (!(row.high > row.low)) bad.push(`${id} empty band`);
      if (bad.length > 20) break;
    }
    assert.equal(bad.length, 0, `unwinnable or bad: ${bad.slice(0, 20).join(", ")}`);
  });

  it("task line and steps never print the target or the witness levers", () => {
    for (const id of [10003, 23456, 33186, 44444, 55555]) {
      const c = greeksCase(id);
      const text =
        greeksTaskLine(c) +
        greeksTypeSteps(c)
          .map((s) => s.body)
          .join(" ");
      for (const row of c.rows) {
        for (const d of [2, 3, 4])
          assert.ok(!text.includes(row.target.toFixed(d)), `${id} leaks target`);
      }
      for (const lever of c.free) {
        const v = c.witness[KEY[lever]];
        if (lever === "strike") assert.ok(!text.includes(`${v}%`), `${id} leaks strike`);
      }
    }
  });

  it("the page wires the case card, Type mode and the held list", () => {
    const src = readFileSync(new URL("../routes/greeks.tsx", import.meta.url), "utf8");
    assert.match(src, /createFileRoute\("\/greeks"\)/);
    assert.match(src, /<CaseMark/);
    assert.match(src, /<TypePanel/);
    assert.match(src, /heldForType\(/);
    assert.match(src, /greeksStart\(caseId\)/);
    const old = readFileSync(new URL("../routes/probe.tsx", import.meta.url), "utf8");
    assert.match(old, /redirect\(\{\s*to: "\/greeks"/);
  });
});
