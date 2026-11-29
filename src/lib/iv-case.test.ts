import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sigmaFrom } from "./cases.ts";
import {
  IV_CASE,
  IV_STRIKES,
  IV_TOLERANCE,
  NORMAL,
  TAIL_SIGMA,
  type PriceLevelId,
} from "./case-ranges.ts";
import { ivCallPrice, ivCase, ivInputs, ivMarketVol } from "./cases.ts";

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

function sample(level: PriceLevelId, n = 2000): number[] {
  return Array.from({ length: n }, (_, i) => level * 10000 + i * Math.floor(9999 / n));
}

describe("Implied vol cases", () => {
  it("tolerance tightens at every step", () => {
    assert.deepEqual(IV_TOLERANCE, { 1: 0.15, 2: 0.1, 3: 0.06, 4: 0.04, 5: 0.025 });
    for (const level of [1, 2, 3, 4] as const) {
      assert.ok(IV_TOLERANCE[level] > IV_TOLERANCE[(level + 1) as PriceLevelId]);
    }
  });

  it("levels 1–2 quote one ATM strike; 3 quotes three; 4–5 quote five", () => {
    assert.deepEqual([...IV_STRIKES[1]], [100]);
    assert.deepEqual([...IV_STRIKES[2]], [100]);
    assert.deepEqual([...IV_STRIKES[3]], [90, 100, 110]);
    assert.deepEqual([...IV_STRIKES[4]], [90, 95, 100, 105, 110]);
    assert.deepEqual([...IV_STRIKES[5]], [90, 95, 100, 105, 110]);
  });

  it("every case is solvable: the hidden true vol prices sit inside their bands", () => {
    for (const level of LEVELS) {
      for (const id of sample(level)) {
        const q = ivCase(id);
        const i = ivInputs(id);
        assert.equal(q.level, level);
        assert.deepEqual(
          q.rows.map((r) => r.strikePct),
          [...IV_STRIKES[level]],
        );
        assert.ok(i.atmPct >= IV_CASE[level].vol!.min && i.atmPct <= IV_CASE[level].vol!.max);
        for (const row of q.rows) {
          const trueVol = ivMarketVol(i, row.strikePct);
          const price = ivCallPrice(i.spot, i.ratePct, i.divPct, i.days, row.strikePct, trueVol);
          assert.ok(
            Math.abs(price - row.market) < 1e-9,
            `${id} ${row.strikePct}: ${price} != ${row.market}`,
          );
          assert.ok(
            price >= row.low && price <= row.high,
            `${id} ${row.strikePct}: generated price outside its band`,
          );
        }
      }
    }
  });

  it("levels 4 and 5 draw ATM vol, slope, and convexity from the tails of normal", () => {
    for (const [level, k] of [
      [4, 2],
      [5, 3],
    ] as const) {
      for (const id of sample(level, 500)) {
        const i = ivInputs(id);
        assert.ok(
          sigmaFrom(i.atmPct, NORMAL.vol) >= k - 1e-9 &&
            sigmaFrom(i.atmPct, NORMAL.vol) <= k + 1 + 1e-9,
          `L${level} vol ${i.atmPct}`,
        );
        assert.ok(
          sigmaFrom(i.slope, NORMAL.slope) >= k - 1e-9 &&
            sigmaFrom(i.slope, NORMAL.slope) <= k + 1 + 1e-9,
          `L${level} slope ${i.slope}`,
        );
        assert.ok(
          sigmaFrom(i.convexity, NORMAL.convexity) >= k - 1e-9 &&
            sigmaFrom(i.convexity, NORMAL.convexity) <= k + 1 + 1e-9,
          `L${level} convexity ${i.convexity}`,
        );
      }
    }
    assert.equal(TAIL_SIGMA[4], 2);
    assert.equal(TAIL_SIGMA[5], 3);
  });

  it("levels 1 and 2 use a flat hidden smile, so every strike is ATM vol", () => {
    for (const id of [...sample(1, 50), ...sample(2, 50)]) {
      const i = ivInputs(id);
      assert.equal(i.slope, 0);
      assert.equal(i.convexity, 0);
      assert.ok(Math.abs(ivMarketVol(i, 100) - i.atmPct) < 1e-9);
    }
  });
});
