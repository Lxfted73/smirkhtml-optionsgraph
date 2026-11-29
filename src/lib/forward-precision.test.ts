import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { forwardCase, forwardInputs } from "./cases.ts";
import {
  FORWARD_CASE,
  FORWARD_HELD,
  FORWARD_STEPS,
  FORWARD_TOLERANCE,
  type PriceLevelId,
  type Range,
} from "./case-ranges.ts";

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

function grid(range: Range, step: number): number[] {
  const n = Math.round((range.max - range.min) / step);
  const out: number[] = [];
  for (let i = 0; i <= n; i++) out.push(Number((range.min + i * step).toFixed(4)));
  return out;
}

function forwardOf(spot: number, ratePct: number, divPct: number, days: number): number {
  return spot * Math.exp(((ratePct - divPct) / 100) * (days / 365));
}

/**
 * True when some point on the given step grid, inside the level's case ranges (held levers fixed),
 * lands the forward inside [target - tol, target + tol].
 */
export function solvableOnSteps(
  level: PriceLevelId,
  target: number,
  tol: number,
  steps: { days: number; rate: number; div: number },
): boolean {
  const daysR = FORWARD_CASE[level].days!;
  const rates = FORWARD_CASE[level].rate
    ? grid(FORWARD_CASE[level].rate!, steps.rate)
    : [FORWARD_HELD.ratePct];
  const divs = FORWARD_CASE[level].div
    ? grid(FORWARD_CASE[level].div!, steps.div)
    : [FORWARD_HELD.divPct];
  const lo = target - tol;
  const hi = target + tol;
  for (const rate of rates) {
    for (const div of divs) {
      const carry = (rate - div) / 100;
      if (Math.abs(carry) < 1e-18) {
        if (FORWARD_HELD.spot >= lo && FORWARD_HELD.spot <= hi) return true;
        continue;
      }
      // Days that put F in the band: 365 * ln((band)/S) / carry.
      const daysFor = (price: number) => (365 * Math.log(price / FORWARD_HELD.spot)) / carry;
      if (lo <= 0) {
        for (let d = daysR.min; d <= daysR.max; d += steps.days) {
          const f = forwardOf(FORWARD_HELD.spot, rate, div, d);
          if (f >= lo && f <= hi) return true;
        }
        continue;
      }
      const a = daysFor(lo);
      const b = daysFor(hi);
      const start = Math.max(daysR.min, Math.ceil(Math.min(a, b) - 1e-9));
      const end = Math.min(daysR.max, Math.floor(Math.max(a, b) + 1e-9));
      if (end >= start) return true;
    }
  }
  return false;
}

describe("Forward precision by level", () => {
  it("tolerance tightens at every step, L1 is 0.25 and L5 is 0.015", () => {
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((l) => FORWARD_TOLERANCE[l as PriceLevelId]),
      [0.25, 0.12, 0.05, 0.03, 0.015],
    );
  });

  it("every case is solvable on the level's own step grid (2000 numbers per level)", () => {
    for (const level of LEVELS) {
      const steps = FORWARD_STEPS[level];
      const tol = FORWARD_TOLERANCE[level];
      for (let n = 0; n < 2000; n++) {
        const id = level * 10000 + n * Math.floor(9999 / 2000);
        const q = forwardCase(id);
        const i = forwardInputs(id);
        const f = forwardOf(i.spot, i.ratePct, i.divPct, i.days);
        assert.ok(
          Math.abs(f - q.target) < 1e-9,
          `${id}: computed F ${f} != target ${q.target}`,
        );
        assert.ok(f >= q.low && f <= q.high, `${id}: generated F outside its band`);
        assert.ok(
          solvableOnSteps(level, q.target, tol, steps),
          `${id}: not solvable on the level ${level} grid`,
        );
      }
    }
  });

  it("at L4 and L5, a 0.1 rate or dividend step from the solution usually leaves the band; a 0.01 step is a usable fine tool", () => {
    // The case only scores F, and the player may set any values in range, so a global coarse-grid
    // search is the wrong test: when carry is small, days alone can fine-tune F. What matters is
    // that once you are on the case's levers, a coarse 0.1 nudge overshoots and a 0.01 nudge does not.
    // L4/L5 bands were widened a little (±0.03 / ±0.015) when every L4/L5 case became multi-lever.
    const want = { 4: 0.4, 5: 0.7 } as const;
    for (const level of [4, 5] as const) {
      const tol = FORWARD_TOLERANCE[level];
      let overshoot = 0;
      let total = 0;
      for (let n = 0; n < 2000; n++) {
        const id = level * 10000 + n * Math.floor(9999 / 2000);
        const i = forwardInputs(id);
        const f = forwardOf(i.spot, i.ratePct, i.divPct, i.days);
        const dCoarse = Math.abs(forwardOf(i.spot, i.ratePct + 0.1, i.divPct, i.days) - f);
        const dFine = Math.abs(forwardOf(i.spot, i.ratePct + 0.01, i.divPct, i.days) - f);
        assert.ok(dFine < tol, `${id}: 0.01 rate step moves F by ${dFine}, not finer than ±${tol}`);
        total++;
        if (dCoarse > tol) overshoot++;
      }
      const share = overshoot / total;
      assert.ok(
        share >= want[level],
        `L${level}: a 0.1 rate step left the band in only ${(share * 100).toFixed(1)}% of cases (want ≥ ${want[level] * 100}%)`,
      );
    }
  });

  it("at L4 and L5, held rate and dividend with days alone usually cannot hit the band", () => {
    for (const level of [4, 5] as const) {
      const daysR = FORWARD_CASE[level].days!;
      let missed = 0;
      let total = 0;
      for (let n = 0; n < 2000; n++) {
        const id = level * 10000 + n * Math.floor(9999 / 2000);
        const q = forwardCase(id);
        total++;
        let hit = false;
        for (let d = daysR.min; d <= daysR.max; d++) {
          const f = forwardOf(FORWARD_HELD.spot, FORWARD_HELD.ratePct, FORWARD_HELD.divPct, d);
          if (f >= q.low && f <= q.high) {
            hit = true;
            break;
          }
        }
        if (!hit) missed++;
      }
      const share = missed / total;
      // Held carry is +2.5%, so days alone only produces forwards a little above 100.
      // Cases drawn with the opposite carry (F below spot) are out of reach; about half of
      // L4/L5 tails fall there. That is the "you must move rate and dividend too" check.
      assert.ok(
        share >= 0.45,
        `L${level}: days alone missed the band in only ${(share * 100).toFixed(1)}% of cases (want ≥ 45%)`,
      );
    }
  });
});
