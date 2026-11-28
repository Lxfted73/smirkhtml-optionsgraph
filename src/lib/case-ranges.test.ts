import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { deltaCase, forwardCase, priceCase, priceInputs, smileCase } from "./cases.ts";
import {
  DELTA_TRAVEL,
  FORWARD_TRAVEL,
  PRICE_CASE,
  PRICE_HELD,
  PRICE_OPEN,
  SMILE_TRAVEL,
  clampToRange,
  priceRange,
  travelOf,
  type PriceLevelId,
  type PriceLeverKey,
} from "./case-ranges.ts";

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];
const STEP: Record<PriceLeverKey, number> = { spot: 1, vol: 0.5, days: 1, rate: 0.1, div: 0.1 };

function onSliderGrid(value: number, min: number, step: number): boolean {
  const k = (value - min) / step;
  return Math.abs(k - Math.round(k)) < 1e-6;
}

describe("price case ranges match the spec table", () => {
  it("has the table values", () => {
    assert.deepEqual(PRICE_CASE[1], { vol: { min: 15, max: 40 } });
    assert.deepEqual(PRICE_CASE[2].spot, { min: 70, max: 150 });
    assert.deepEqual(PRICE_CASE[3].days, { min: 10, max: 120 });
    assert.deepEqual(PRICE_CASE[4].rate, { min: 0, max: 6 });
    assert.deepEqual(PRICE_CASE[4].vol, { min: 12, max: 45 });
    assert.deepEqual(PRICE_CASE[5].div, { min: 0, max: 4 });
    assert.deepEqual(PRICE_CASE[5].spot, { min: 40, max: 200 });
    assert.deepEqual(PRICE_OPEN, {
      spot: { min: 20, max: 400 },
      vol: { min: 5, max: 80 },
      days: { min: 1, max: 365 },
      rate: { min: 0, max: 10 },
      div: { min: 0, max: 8 },
    });
  });

  it("every sampled input is inside the clipped slider and on its grid", () => {
    for (const level of LEVELS) {
      const free = PRICE_CASE[level];
      for (let n = 0; n < 1500; n++) {
        const input = priceInputs(level * 10000 + n * 6);
        assert.equal(input.level, level);
        const values: Record<PriceLeverKey, number> = {
          spot: input.spot,
          vol: input.atmPct,
          days: input.days,
          rate: input.ratePct,
          div: input.divPct,
        };
        for (const lever of Object.keys(values) as PriceLeverKey[]) {
          const range = priceRange(level, lever, true);
          assert.ok(values[lever] >= range.min && values[lever] <= range.max, `${level} ${lever} ${values[lever]}`);
          if (free[lever]) {
            assert.ok(onSliderGrid(values[lever], range.min, STEP[lever]), `${level} ${lever} grid ${values[lever]}`);
          }
        }
        // held levers equal the case constants
        if (!free.spot) assert.equal(input.spot, PRICE_HELD.spot);
        if (!free.days) assert.equal(input.days, PRICE_HELD.days);
        if (!free.rate) assert.equal(input.ratePct, PRICE_HELD.ratePct);
        if (!free.div) assert.equal(input.divPct, PRICE_HELD.divPct);
      }
    }
  });

  it("the ends of every free range are reachable by the generator", () => {
    for (const level of LEVELS) {
      const seen: Record<string, { lo: number; hi: number }> = {};
      for (let n = 0; n < 20000; n++) {
        const i = priceInputs(level * 10000 + n);
        for (const [k, v] of Object.entries({ spot: i.spot, vol: i.atmPct, days: i.days, rate: i.ratePct, div: i.divPct })) {
          const s = (seen[k] ??= { lo: v, hi: v });
          s.lo = Math.min(s.lo, v);
          s.hi = Math.max(s.hi, v);
        }
      }
      for (const lever of Object.keys(PRICE_CASE[level]) as PriceLeverKey[]) {
        const range = PRICE_CASE[level][lever]!;
        const s = seen[lever];
        assert.ok(s.lo - range.min <= STEP[lever] * 3, `${level} ${lever} low end ${s.lo}`);
        assert.ok(range.max - s.hi <= STEP[lever] * 3, `${level} ${lever} high end ${s.hi}`);
      }
    }
  });

  it("priceCase still returns a target for those inputs", () => {
    const quiz = priceCase(30042);
    assert.equal(quiz.level, 3);
    assert.ok(quiz.low < quiz.target && quiz.target < quiz.high);
  });
});

describe("other pages: generator draws stay inside the case travel", () => {
  it("forward", () => {
    // forwardCase draws spot, rate, div and days from FORWARD_TRAVEL case ranges, so the
    // forward it targets can be built from the clipped sliders.
    for (let id = 1000; id < 4000; id++) {
      const band = forwardCase(id);
      const t = FORWARD_TRAVEL;
      const lo = t.spot.case.min * Math.exp((t.rate.case.min - t.div.case.max) / 100 * (t.days.case.min / 365));
      const hi = t.spot.case.max * Math.exp((t.rate.case.max - t.div.case.min) / 100 * (t.days.case.max / 365));
      assert.ok(band.target >= lo - 1e-9 && band.target <= hi + 1e-9, `${id} ${band.target}`);
    }
  });

  it("delta and smile targets exist for the whole range", () => {
    for (let id = 1000; id < 2000; id++) {
      const d = deltaCase(id);
      assert.ok(d.target > 0.5 && d.target < 1.2, `delta ${id} ${d.target}`);
      const s = smileCase(id);
      assert.ok(s.atm.target >= SMILE_TRAVEL.vol.case.min / 100 - 1e-12);
      assert.ok(s.atm.target <= SMILE_TRAVEL.vol.case.max / 100 + 1e-12);
    }
    assert.equal(DELTA_TRAVEL.days.case.min, 14);
  });
});

describe("travel helpers", () => {
  it("travelOf picks open or case", () => {
    assert.deepEqual(travelOf(FORWARD_TRAVEL.spot, true), { min: 50, max: 200 });
    assert.deepEqual(travelOf(FORWARD_TRAVEL.spot, false), { min: 20, max: 400 });
  });
  it("clamps to the nearest edge", () => {
    assert.equal(clampToRange(30, { min: 70, max: 150 }), 70);
    assert.equal(clampToRange(300, { min: 70, max: 150 }), 150);
    assert.equal(clampToRange(100, { min: 70, max: 150 }), 100);
  });
});
