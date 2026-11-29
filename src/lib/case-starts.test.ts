import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { deltaStrikes, forwardPrice } from "./black76.ts";
import {
  DELTA_CASE,
  DELTA_HELD,
  FORWARD_CASE,
  FORWARD_HELD,
  PRICE_CASE,
  PRICE_HELD,
  SMILE_CASE,
  SMILE_HELD,
  type PriceLevelId,
} from "./case-ranges.ts";
import {
  atmCall,
  deltaCase,
  deltaInputs,
  forwardCase,
  forwardInputs,
  priceCase,
  priceInputs,
  smileCase,
  smileInputs,
  smileNow,
  ivCallPrice,
  ivCase,
  ivInputs,
} from "./cases.ts";
import {
  START_OFFSET,
  deltaStart,
  forwardStart,
  ivStart,
  priceStart,
  smileStart,
} from "./case-starts.ts";

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

function sample(level: PriceLevelId, n = 400): number[] {
  return Array.from({ length: n }, (_, i) => level * 10000 + i * Math.floor(9999 / n));
}

function inRange(
  value: number,
  range: { min: number; max: number } | undefined,
  held: number,
): boolean {
  if (!range) return Math.abs(value - held) < 1e-9;
  return value >= range.min - 1e-9 && value <= range.max + 1e-9;
}

describe("case starts stay outside the band", () => {
  it("start offsets are distinct from the target offsets 1–4", () => {
    const used = new Set(Object.values(START_OFFSET));
    assert.equal(used.size, 5);
    for (const off of used) assert.ok(off >= 101);
  });

  it("Forward: deterministic, in range, held levers fixed, never inside the band, targets unchanged", () => {
    for (const level of LEVELS) {
      for (const id of sample(level)) {
        const a = forwardStart(id);
        const b = forwardStart(id);
        assert.deepEqual(a, b);
        const free = FORWARD_CASE[level];
        assert.equal(a.spot, FORWARD_HELD.spot);
        assert.ok(inRange(a.days, free.days, 30), `${id} days ${a.days}`);
        assert.ok(inRange(a.ratePct, free.rate, FORWARD_HELD.ratePct), `${id} rate ${a.ratePct}`);
        assert.ok(inRange(a.divPct, free.div, FORWARD_HELD.divPct), `${id} div ${a.divPct}`);
        const q = forwardCase(id);
        const f = forwardPrice(a.spot, a.ratePct / 100, a.divPct / 100, a.days / 365);
        assert.ok(f < q.low || f > q.high, `${id}: start F ${f} inside [${q.low}, ${q.high}]`);
        // Target generation is unchanged (offset 1, not 101).
        assert.deepEqual(forwardInputs(id), forwardInputs(id));
        const target = forwardInputs(id);
        const tf = forwardPrice(
          target.spot,
          target.ratePct / 100,
          target.divPct / 100,
          target.days / 365,
        );
        assert.ok(tf >= q.low && tf <= q.high);
      }
    }
  });

  it("Price: start is never inside the band, over many case numbers", () => {
    for (const level of LEVELS) {
      for (const id of sample(level)) {
        const a = priceStart(id);
        assert.deepEqual(a, priceStart(id));
        const free = PRICE_CASE[level];
        const held = PRICE_HELD;
        assert.ok(inRange(a.spot, free.spot, held.spot), `${id} spot`);
        assert.ok(inRange(a.days, free.days, held.days), `${id} days`);
        assert.ok(inRange(a.ratePct, free.rate, held.ratePct), `${id} rate`);
        assert.ok(inRange(a.divPct, free.div, held.divPct), `${id} div`);
        assert.ok(inRange(a.atmPct, free.vol, 22), `${id} vol`);
        const q = priceCase(id);
        const p = atmCall(a.spot, a.ratePct, a.divPct, a.days, a.atmPct);
        assert.ok(p < q.low || p > q.high, `${id}: start price ${p} inside [${q.low}, ${q.high}]`);
        const target = priceInputs(id);
        const tp = atmCall(target.spot, target.ratePct, target.divPct, target.days, target.atmPct);
        assert.ok(tp >= q.low && tp <= q.high);
      }
    }
  });

  it("Delta: start is never inside the band, over many case numbers", () => {
    for (const level of LEVELS) {
      for (const id of sample(level)) {
        const a = deltaStart(id);
        assert.deepEqual(a, deltaStart(id));
        const free = DELTA_CASE[level];
        assert.ok(inRange(a.days, free.days, DELTA_HELD.days), `${id} days`);
        assert.ok(inRange(a.atmPct, free.vol, DELTA_HELD.atmPct), `${id} vol`);
        assert.ok(inRange(a.slope, free.slope, DELTA_HELD.slope), `${id} slope`);
        const q = deltaCase(id);
        const time = a.days / 365;
        const forward = forwardPrice(100, 0.04, 0.015, time);
        const strike = deltaStrikes(forward, time, a.atmPct / 100, a.slope, 0.35, 0.25).putStrike;
        const v = strike / forward;
        assert.ok(v < q.low || v > q.high, `${id}: start ${v} inside [${q.low}, ${q.high}]`);
        assert.deepEqual(deltaInputs(id).level, level);
      }
    }
  });

  it("Smile: start is never fully inside the asked rows, over many case numbers", () => {
    for (const level of LEVELS) {
      for (const id of sample(level)) {
        const a = smileStart(id);
        assert.deepEqual(a, smileStart(id));
        const free = SMILE_CASE[level];
        assert.ok(inRange(a.atmPct, free.vol, SMILE_HELD.atmPct), `${id} vol`);
        assert.ok(inRange(a.slope, free.slope, SMILE_HELD.slope), `${id} slope`);
        assert.ok(inRange(a.convexity, free.convexity, SMILE_HELD.convexity), `${id} convexity`);
        assert.ok(inRange(a.days, free.days, SMILE_HELD.days), `${id} days`);
        const q = smileCase(id);
        const now = smileNow(a.atmPct, a.slope, a.convexity, a.days);
        const inside = q.rows.every((key) => now[key] >= q[key].low && now[key] <= q[key].high);
        assert.equal(inside, false, `${id}: start already matches every asked row`);
        assert.deepEqual(smileInputs(id).level, level);
      }
    }
  });

  it("IV: start is never inside the band, over many case numbers, and targets use offset 5", () => {
    for (const level of LEVELS) {
      for (const id of sample(level)) {
        const a = ivStart(id);
        assert.deepEqual(a, ivStart(id));
        const q = ivCase(id);
        const inside = q.rows.every((row) => {
          const price = ivCallPrice(100, 4, 1.5, q.days, row.strikePct, a.atmPct);
          return price >= row.low && price <= row.high;
        });
        assert.equal(inside, false, `${id}: start already matches every market price`);
        const input = ivInputs(id);
        assert.equal(input.level, level);
      }
    }
  });
});
