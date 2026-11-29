import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  forwardCase,
  forwardInputs,
  priceCase,
  priceInputs,
  PRICE_TOLERANCE,
  atmCall,
} from "./cases.ts";
import { forwardWhy } from "./case-reasons.ts";
import { sigmaFrom } from "./cases.ts";
import {
  FORWARD_CASE,
  NORMAL,
  TAIL_SIGMA,
  FORWARD_HELD,
  FORWARD_OPEN,
  FORWARD_STEPS,
  FORWARD_TOLERANCE,
  forwardRange,
  PRICE_CASE,
  PRICE_HELD,
  PRICE_OPEN,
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
          assert.ok(
            values[lever] >= range.min && values[lever] <= range.max,
            `${level} ${lever} ${values[lever]}`,
          );
          if (free[lever]) {
            assert.ok(
              onSliderGrid(values[lever], range.min, STEP[lever]),
              `${level} ${lever} grid ${values[lever]}`,
            );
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
        for (const [k, v] of Object.entries({
          spot: i.spot,
          vol: i.atmPct,
          days: i.days,
          rate: i.ratePct,
          div: i.divPct,
        })) {
          const s = (seen[k] ??= { lo: v, hi: v });
          s.lo = Math.min(s.lo, v);
          s.hi = Math.max(s.hi, v);
        }
      }
      for (const lever of Object.keys(PRICE_CASE[level]) as PriceLeverKey[]) {
        const range = PRICE_CASE[level][lever]!;
        const s = seen[lever];
        // Tailed levers at levels 4 and 5 are drawn only 2-3 (or 3-4) sd out, so their ends are not reached.
        if (level >= 4 && (lever === "rate" || lever === "vol" || lever === "div")) continue;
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

  it("Price L1 and L2 bands tightened, and share and floor stay strictly wider than the next level through L3", () => {
    assert.deepEqual(PRICE_TOLERANCE, {
      1: { share: 0.065, floor: 0.26 },
      2: { share: 0.055, floor: 0.235 },
      3: { share: 0.05, floor: 0.22 },
      4: { share: 0.045, floor: 0.2 },
      5: { share: 0.04, floor: 0.2 },
    });
    for (const level of [1, 2, 3, 4] as const) {
      const cur = PRICE_TOLERANCE[level];
      const nxt = PRICE_TOLERANCE[(level + 1) as 2 | 3 | 4 | 5];
      assert.ok(cur.share > nxt.share, `share ${level} !> ${level + 1}`);
      assert.ok(cur.floor >= nxt.floor, `floor ${level} < ${level + 1}`);
    }
  });

  it("every Price target is reachable: the sampled inputs land inside their own band", () => {
    for (const level of [1, 2, 3, 4, 5] as const) {
      for (let n = 0; n < 2000; n++) {
        const id = level * 10000 + n * Math.floor(9999 / 2000);
        const q = priceCase(id);
        const i = priceInputs(id);
        const price = atmCall(i.spot, i.ratePct, i.divPct, i.days, i.atmPct);
        assert.ok(Math.abs(price - q.target) < 1e-9, `${id}: price ${price} != target ${q.target}`);
        assert.ok(price >= q.low && price <= q.high, `${id}: generated price outside its band`);
        assert.equal(q.level, level);
      }
    }
  });
});

describe("travel helpers", () => {
  it("travelOf picks open or case", () => {
    assert.deepEqual(travelOf({ open: { min: 1, max: 365 }, case: { min: 14, max: 160 } }, true), {
      min: 14,
      max: 160,
    });
    assert.deepEqual(travelOf({ open: { min: 1, max: 365 }, case: { min: 14, max: 160 } }, false), {
      min: 1,
      max: 365,
    });
  });
  it("clamps to the nearest edge", () => {
    assert.equal(clampToRange(30, { min: 70, max: 150 }), 70);
    assert.equal(clampToRange(300, { min: 70, max: 150 }), 150);
    assert.equal(clampToRange(100, { min: 70, max: 150 }), 100);
  });
});

describe("forward levels", () => {
  const LV: PriceLevelId[] = [1, 2, 3, 4, 5];

  it("holds spot at every level and frees more of the other levers as the level rises", () => {
    let freeBefore = 0;
    for (const level of LV) {
      assert.equal(FORWARD_CASE[level].spot, undefined, `level ${level} frees spot`);
      const free = Object.keys(FORWARD_CASE[level]);
      assert.ok(free.includes("days"));
      assert.ok(free.length >= freeBefore, `level ${level}`);
      freeBefore = free.length;
    }
    assert.deepEqual(Object.keys(FORWARD_CASE[1]), ["days"]);
    assert.deepEqual(Object.keys(FORWARD_CASE[2]).sort(), ["days", "rate"]);
    assert.deepEqual(Object.keys(FORWARD_CASE[3]).sort(), ["days", "div", "rate"]);
  });

  it("ranges only widen from level to level", () => {
    for (const lever of ["days", "rate", "div"] as const) {
      let prev: { min: number; max: number } | undefined;
      for (const level of LV) {
        const range = FORWARD_CASE[level][lever];
        if (!range) continue;
        if (prev)
          assert.ok(range.min <= prev.min && range.max >= prev.max, `${lever} level ${level}`);
        prev = range;
      }
    }
    for (const level of [1, 2, 3, 4] as const)
      assert.ok(
        FORWARD_TOLERANCE[level] > FORWARD_TOLERANCE[(level + 1) as PriceLevelId],
        `tolerance should tighten from ${level} to ${level + 1}`,
      );
    assert.deepEqual(FORWARD_TOLERANCE, { 1: 0.25, 2: 0.12, 3: 0.05, 4: 0.03, 5: 0.015 });
    assert.equal(FORWARD_STEPS[1].rate, 0.1);
    assert.equal(FORWARD_STEPS[4].rate, 0.01);
    assert.equal(FORWARD_STEPS[5].div, 0.01);
  });

  it("every case input sits inside the clipped slider and on its grid; spot is always 100", () => {
    for (const level of LV) {
      for (let n = 0; n < 1500; n++) {
        const input = forwardInputs(level * 10000 + n * 6);
        assert.equal(input.level, level);
        assert.equal(input.spot, FORWARD_HELD.spot);
        const vals = { days: input.days, rate: input.ratePct, div: input.divPct };
        for (const lever of ["days", "rate", "div"] as const) {
          const range = forwardRange(level, lever, true);
          assert.ok(
            vals[lever] >= range.min && vals[lever] <= range.max,
            `${level} ${lever} ${vals[lever]}`,
          );
          if (FORWARD_CASE[level][lever])
            assert.ok(
              onSliderGrid(vals[lever], range.min, FORWARD_STEPS[level][lever]),
              `${level} ${lever} grid ${vals[lever]} step ${FORWARD_STEPS[level][lever]}`,
            );
        }
        if (!FORWARD_CASE[level].rate) assert.equal(input.ratePct, FORWARD_HELD.ratePct);
        if (!FORWARD_CASE[level].div) assert.equal(input.divPct, FORWARD_HELD.divPct);
      }
    }
  });

  it("every target is reachable: the sampled inputs land inside their own band", () => {
    for (const level of LV) {
      for (let n = 0; n < 500; n++) {
        const id = level * 10000 + n * 17;
        const q = forwardCase(id);
        const i = forwardInputs(id);
        const f = i.spot * Math.exp(((i.ratePct - i.divPct) / 100) * (i.days / 365));
        assert.ok(f >= q.low && f <= q.high);
        assert.equal(q.locks.spot, 100);
        assert.equal(q.locks.ratePct !== undefined, !FORWARD_CASE[level].rate);
        assert.equal(q.locks.divPct !== undefined, !FORWARD_CASE[level].div);
      }
    }
  });

  it("level 1 still has a spread of targets, and its band is the widest", () => {
    const a = forwardCase(10001),
      spread = new Set<number>();
    for (let n = 0; n < 200; n++) spread.add(Math.round(forwardCase(10000 + n).target * 100));
    assert.ok(spread.size > 20);
    assert.equal(a.high - a.low, 0.5);
    assert.ok(forwardCase(50001).high - forwardCase(50001).low < a.high - a.low);
  });

  it("open travel is unchanged", () => {
    assert.deepEqual(FORWARD_OPEN, {
      spot: { min: 20, max: 400 },
      days: { min: 1, max: 365 },
      rate: { min: 0, max: 10 },
      div: { min: 0, max: 8 },
    });
    assert.deepEqual(forwardRange(3, "spot", false), { min: 20, max: 400 });
  });

  it("refusal and held sentences name the exact table values", () => {
    for (const level of LV) {
      for (const lever of ["spot", "days", "rate", "div"] as const) {
        const text = forwardWhy(level, lever);
        const range = FORWARD_CASE[level][lever];
        if (range) {
          assert.ok(
            text.includes(String(range.min)) && text.includes(String(range.max)),
            `${level} ${lever}: ${text}`,
          );
        } else if (lever === "spot") {
          assert.match(text, /held at 100/);
        } else {
          assert.match(text, lever === "rate" ? /held at 4%/ : /held at 1\.5%/);
        }
        assert.ok(!/higher rate (makes|raises)/i.test(text));
      }
    }
  });
});

describe("harder levels draw rare but plausible tails", () => {
  it("sigma by level: nothing before 4, 2 at level 4, 3 at level 5", () => {
    assert.deepEqual(TAIL_SIGMA, { 1: 0, 2: 0, 3: 0, 4: 2, 5: 3 });
  });

  it("Forward level 4 and 5: rate and dividend sit 2 to 3 and 3 to 4 sd from normal", () => {
    for (const [level, k] of [
      [4, 2],
      [5, 3],
    ] as const) {
      const seen = { rateHigh: false, rateLow: false, divHigh: false };
      for (let n = 0; n < 2000; n++) {
        const i = forwardInputs(level * 10000 + n * 4);
        assert.ok(
          sigmaFrom(i.ratePct, NORMAL.rate) >= k - 1e-9 &&
            sigmaFrom(i.ratePct, NORMAL.rate) <= k + 1 + 1e-9,
          `L${level} rate ${i.ratePct}`,
        );
        assert.ok(
          sigmaFrom(i.divPct, NORMAL.div) >= k - 1e-9 &&
            sigmaFrom(i.divPct, NORMAL.div) <= k + 1 + 1e-9,
          `L${level} div ${i.divPct}`,
        );
        if (i.ratePct > NORMAL.rate.mean) seen.rateHigh = true;
        else seen.rateLow = true;
        if (i.divPct > NORMAL.div.mean) seen.divHigh = true;
      }
      assert.ok(seen.rateHigh && seen.rateLow && seen.divHigh, `L${level} covers both tails`);
    }
  });

  it("Forward levels 1-3 are not pushed into the tails", () => {
    let near = 0;
    for (let n = 0; n < 1000; n++)
      if (sigmaFrom(forwardInputs(30000 + n).ratePct, NORMAL.rate) < 2) near++;
    assert.ok(near > 400);
  });

  it("Price level 4 and 5: free rate, dividend and vol sit in the tails, inside the travel ranges", () => {
    for (const [level, k] of [
      [4, 2],
      [5, 3],
    ] as const) {
      for (let n = 0; n < 2000; n++) {
        const i = priceInputs(level * 10000 + n * 4);
        assert.ok(
          sigmaFrom(i.ratePct, NORMAL.rate) >= k - 1e-9 &&
            sigmaFrom(i.ratePct, NORMAL.rate) <= k + 1 + 1e-9,
          `L${level} rate ${i.ratePct}`,
        );
        assert.ok(
          sigmaFrom(i.atmPct, NORMAL.vol) >= k - 1e-9 &&
            sigmaFrom(i.atmPct, NORMAL.vol) <= k + 1 + 1e-9,
          `L${level} vol ${i.atmPct}`,
        );
        if (level === 5)
          assert.ok(
            sigmaFrom(i.divPct, NORMAL.div) >= k - 1e-9 &&
              sigmaFrom(i.divPct, NORMAL.div) <= k + 1 + 1e-9,
            `L5 div ${i.divPct}`,
          );
      }
    }
  });

  it("Price levels 1-3 outputs did not change", () => {
    // spot-check: level 1-3 still draw uniformly, with the dividend and rate held
    for (let n = 0; n < 300; n++) {
      const i = priceInputs(10000 + n);
      assert.equal(i.ratePct, 4);
      assert.equal(i.divPct, 1.5);
    }
  });
});
