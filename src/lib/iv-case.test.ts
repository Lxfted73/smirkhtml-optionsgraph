import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sigmaFrom } from "./cases.ts";
import {
  IV_CASE,
  IV_DAYS,
  IV_STRIKES,
  IV_TOLERANCE,
  NORMAL,
  TAIL_SIGMA,
  type PriceLevelId,
} from "./case-ranges.ts";
import { ivCallPrice, ivCase, ivHeldFixed, ivInputs, ivMarketVol, ivPriceBand } from "./cases.ts";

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

  it("each case quotes exactly one strike, from the level's pool", () => {
    assert.deepEqual([...IV_STRIKES[1]], [100]);
    assert.deepEqual([...IV_STRIKES[2]], [100]);
    assert.deepEqual([...IV_STRIKES[3]], [90, 100, 110]);
    assert.deepEqual([...IV_STRIKES[4]], [90, 95, 100, 105, 110]);
    assert.deepEqual([...IV_STRIKES[5]], [90, 95, 100, 105, 110]);
    for (const id of [...sample(1, 20), ...sample(2, 20)]) {
      const q = ivCase(id);
      assert.deepEqual(q.rows.map((r) => r.strikePct), [100]);
    }
    for (const level of [3, 4, 5] as const) {
      const seen = new Set<number>();
      for (const id of sample(level, 80)) {
        const q = ivCase(id);
        assert.equal(q.rows.length, 1);
        assert.ok(IV_STRIKES[level].includes(q.rows[0].strikePct), `L${level} ${id}`);
        seen.add(q.rows[0].strikePct);
      }
      assert.ok(seen.size > 1, `L${level} should not pin every case to one strike`);
    }
  });

  it("every case is solvable: the hidden true vol prices sit inside their bands", () => {
    for (const level of LEVELS) {
      for (const id of sample(level)) {
        const q = ivCase(id);
        const i = ivInputs(id);
        assert.equal(q.level, level);
        assert.equal(q.rows.length, 1);
        assert.ok(IV_STRIKES[level].includes(q.rows[0].strikePct));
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

  it("L1 and L2 held-fixed lists state S, F, K, T, r, q, and a flat smile", () => {
    for (const id of [10000, 20000]) {
      const q = ivCase(id);
      const items = ivHeldFixed(q.level, q.rows[0], q.forward, q.days);
      const map = Object.fromEntries(items.map((item) => [item.label, item.value]));
      assert.equal(map.S, "100");
      assert.equal(map.F, q.forward.toFixed(2));
      assert.equal(map.K, `${q.rows[0].strike.toFixed(2)} (= F)`);
      assert.equal(map.T, "30d (30/365)");
      assert.equal(map.r, "4%");
      assert.equal(map.q, "1.5%");
      assert.equal(map["α (slope)"], "0");
      assert.equal(map["β (curvature)"], "0");
    }
  });

  it("L3–L5 held-fixed lists keep market terms but do not leak hidden α or β", () => {
    for (const id of [30000, 40000, 50000]) {
      const q = ivCase(id);
      const row = q.rows[0];
      const items = ivHeldFixed(q.level, row, q.forward, q.days);
      const labels = items.map((item) => item.label);
      assert.deepEqual(labels, ["S", "F", "K", "T", "r", "q"]);
      const map = Object.fromEntries(items.map((item) => [item.label, item.value]));
      assert.equal(map.S, "100");
      assert.equal(map.F, q.forward.toFixed(2));
      assert.equal(
        map.K,
        Math.abs(row.strikePct - 100) < 1e-9
          ? `${row.strike.toFixed(2)} (= F)`
          : `${row.strike.toFixed(2)} (${row.strikePct}% of F)`,
      );
      assert.equal(map.T, `${q.days}d (${q.days}/365)`);
      assert.equal(map.r, "4%");
      assert.equal(map.q, "1.5%");
    }
  });

  it("L1 and L2 hold days at 30; L3–L5 draw days inside widening ranges", () => {
    assert.equal(IV_DAYS[1], null);
    assert.equal(IV_DAYS[2], null);
    assert.equal(IV_DAYS[3]?.min, 14);
    assert.equal(IV_DAYS[3]?.max, 120);
    assert.ok(IV_DAYS[3]!.min >= IV_DAYS[4]!.min && IV_DAYS[3]!.max <= IV_DAYS[4]!.max);
    assert.ok(IV_DAYS[4]!.min >= IV_DAYS[5]!.min && IV_DAYS[4]!.max <= IV_DAYS[5]!.max);
    for (const id of sample(1, 40)) assert.equal(ivInputs(id).days, 30);
    for (const id of sample(2, 40)) assert.equal(ivInputs(id).days, 30);
    for (const level of [3, 4, 5] as const) {
      const seen = new Set<number>();
      for (const id of sample(level, 80)) {
        const i = ivInputs(id);
        const range = IV_DAYS[level]!;
        assert.ok(i.days >= range.min && i.days <= range.max, `L${level} days ${i.days}`);
        assert.equal(ivInputs(id).days, i.days);
        seen.add(i.days);
      }
      assert.ok(seen.size > 1, `L${level} should not pin every case to one expiry`);
    }
  });

  it("Type mode can show a price band at every level when the case is on", () => {
    for (const level of LEVELS) {
      for (const id of sample(level, 30)) {
        const q = ivCase(id);
        assert.equal(q.rows.length, 1);
        const row = q.rows[0];
        const band = ivPriceBand(true, row);
        assert.ok(band, `${id} missing band`);
        assert.equal(band.low, row.low);
        assert.equal(band.high, row.high);
        assert.ok(band.high - band.low > 0, `${id} zero-width band`);
        assert.ok(Math.abs(band.high - band.low - 2 * IV_TOLERANCE[level]) < 1e-9);
        assert.equal(ivPriceBand(false, row), undefined);
      }
    }
  });
});
