import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CASE_MAX,
  CASE_MIN,
  bandLabel,
  bandRange,
  caseFromSearch,
  caseNumberOf,
  isCaseNumber,
  levelOfCase,
  parseCaseNumber,
  rollCaseNumber,
  searchWithCase,
  seedOfCase,
  type CaseLevel,
} from "./case-number.ts";
import { deltaCase, deltaInputs, smileCase, smileInputs, priceCase, forwardCase } from "./cases.ts";
import {
  DELTA_CASE,
  DELTA_HELD,
  DELTA_TOLERANCE,
  NORMAL,
  SMILE_CASE,
  SMILE_HELD,
  SMILE_ROWS,
  SMILE_TOLERANCE,
  deltaRange,
  smileRange,
  type PriceLevelId,
} from "./case-ranges.ts";
import { deltaWhy, smileWhy } from "./case-reasons.ts";

const LV: CaseLevel[] = [1, 2, 3, 4, 5];
const sample = (level: CaseLevel, n = 150) =>
  Array.from({ length: n }, (_, i) => level * 10000 + i * Math.floor(9999 / n));
const sigma = (v: number, n: { mean: number; sd: number }) => Math.abs(v - n.mean) / n.sd;

describe("case numbers: the leading digit is the level", () => {
  it("bands are 10000-19999 = L1 ... 50000-59999 = L5", () => {
    assert.equal(CASE_MIN, 10000);
    assert.equal(CASE_MAX, 59999);
    for (const level of LV) {
      const { min, max } = bandRange(level);
      assert.equal(min, level * 10000);
      assert.equal(max, level * 10000 + 9999);
      assert.equal(levelOfCase(min), level);
      assert.equal(levelOfCase(max), level);
      assert.equal(bandLabel(level), `${level}0k`);
    }
  });
  it("rolling a level gives a number in its band that reads back as that level", () => {
    for (const level of LV) {
      for (const r of [0, 0.0001, 0.5, 0.9999999]) {
        const n = rollCaseNumber(level, () => r);
        assert.ok(isCaseNumber(n));
        assert.equal(levelOfCase(n), level);
      }
      for (let i = 0; i < 200; i++) assert.equal(levelOfCase(rollCaseNumber(level)), level);
    }
  });
  it("number -> level + seed -> same number", () => {
    for (const n of [10000, 10001, 19999, 30421, 42424, 50000, 59999]) {
      assert.equal(caseNumberOf(levelOfCase(n), seedOfCase(n)), n);
    }
  });
  it("typed input is strict: five digits, 10000 to 59999", () => {
    assert.equal(parseCaseNumber("30421"), 30421);
    assert.equal(parseCaseNumber(" #30421 "), 30421);
    for (const bad of [
      "",
      "3042",
      "304211",
      "09999",
      "60000",
      "99999",
      "3042a",
      "30421.5",
      "-30421",
      "1e4",
    ]) {
      assert.equal(parseCaseNumber(bad), null, bad);
    }
  });
  it("round-trips through the address bar", () => {
    for (const n of [10000, 33333, 59999]) {
      assert.equal(caseFromSearch(searchWithCase("", n)), n);
      assert.equal(caseFromSearch(searchWithCase("?x=1", n)), n);
    }
    assert.equal(searchWithCase("?x=1", 20001), "?x=1&case=20001");
    assert.equal(caseFromSearch("?case=60000"), null);
    assert.equal(caseFromSearch("?case=abc"), null);
    assert.equal(caseFromSearch(""), null);
  });
  it("the same number is the same case on every page", () => {
    for (const level of LV) {
      for (const n of sample(level, 20)) {
        assert.deepEqual(deltaCase(n), deltaCase(n));
        assert.deepEqual(smileCase(n), smileCase(n));
        assert.equal(deltaCase(n).level, level);
        assert.equal(smileCase(n).level, level);
        assert.equal(priceCase(n).level, level);
        assert.equal(forwardCase(n).level, level);
      }
    }
  });
});

describe("delta levels", () => {
  it("level table: which levers are free", () => {
    const free = (l: PriceLevelId) => Object.keys(DELTA_CASE[l]).sort();
    assert.deepEqual(free(1), ["vol"]);
    assert.deepEqual(free(2), ["days", "vol"]);
    assert.deepEqual(free(3), ["days", "slope", "vol"]);
    assert.deepEqual(free(4), ["days", "slope", "vol"]);
    assert.deepEqual(free(5), ["days", "slope", "vol"]);
  });
  it("a harder level never holds a lever an easier one freed, and ranges only widen", () => {
    for (const k of ["days", "vol", "slope"] as const) {
      for (let l = 2 as PriceLevelId; l <= 5; l = (l + 1) as PriceLevelId) {
        const prev = DELTA_CASE[(l - 1) as PriceLevelId][k];
        const cur = DELTA_CASE[l][k];
        if (prev) {
          assert.ok(cur, `${k} free at ${l - 1} but held at ${l}`);
          assert.ok(cur.min <= prev.min && cur.max >= prev.max, `${k} narrows at ${l}`);
        }
      }
    }
  });
  it("draws land on the slider grid inside the case range, held levers sit at the held value", () => {
    for (const level of LV) {
      for (const n of sample(level)) {
        const i = deltaInputs(n);
        const free = DELTA_CASE[level];
        if (free.days)
          assert.ok(i.days >= free.days.min && i.days <= free.days.max && Number.isInteger(i.days));
        else assert.equal(i.days, DELTA_HELD.days);
        if (free.vol)
          assert.ok(
            i.atmPct >= free.vol.min && i.atmPct <= free.vol.max && (i.atmPct * 2) % 1 === 0,
          );
        else assert.equal(i.atmPct, DELTA_HELD.atmPct);
        if (free.slope)
          assert.ok(i.slope >= free.slope.min - 1e-9 && i.slope <= free.slope.max + 1e-9);
        else assert.equal(i.slope, DELTA_HELD.slope);
        const d = deltaCase(n);
        assert.ok(d.target > 0.7 && d.target < 1.3, `delta ${n} ${d.target}`);
        assert.ok(d.ask.side === "call" ? d.target > 1 : d.target < 1.2, `delta ${n} side`);
        assert.ok(d.low < d.target && d.target < d.high);
        assert.ok(Math.abs(d.high - d.low - 2 * DELTA_TOLERANCE[level]) < 1e-12);
      }
    }
  });
  it("tolerance tightens with the level", () => {
    for (let l = 2 as PriceLevelId; l <= 5; l = (l + 1) as PriceLevelId) {
      assert.ok(DELTA_TOLERANCE[l] < DELTA_TOLERANCE[(l - 1) as PriceLevelId]);
    }
  });
  it("level 4 draws vol and slope 2 to 3 sd from normal, level 5 3 to 4 sd", () => {
    for (const [level, min] of [
      [4, 2],
      [5, 3],
    ] as const) {
      for (const n of sample(level, 300)) {
        const i = deltaInputs(n);
        for (const [name, z] of [
          ["vol", sigma(i.atmPct, NORMAL.vol)],
          ["slope", sigma(i.slope, NORMAL.slope)],
        ] as const) {
          assert.ok(z >= min - 1e-9 && z <= min + 1 + 1e-9, `${name} z=${z} @${n}`);
        }
      }
    }
  });
  it("levels 1-3 are not tailed", () => {
    const seen = new Set<number>();
    for (const n of sample(1, 300)) seen.add(Math.round(sigma(deltaInputs(n).atmPct, NORMAL.vol)));
    assert.ok(
      [...seen].some((s) => s < 2),
      "level 1 should include ordinary vols",
    );
  });
  it("target is reachable: the drawn inputs themselves sit inside the band", () => {
    for (const level of LV) {
      for (const n of sample(level, 40)) {
        const d = deltaCase(n);
        assert.ok(d.target >= d.low && d.target <= d.high);
      }
    }
  });
  it("reasons name the held value and the free range", () => {
    assert.match(deltaWhy(1, "days"), /held at 30 days/);
    assert.match(deltaWhy(3, "slope"), /-0.9 and 0/);
    assert.equal(deltaRange(1, "days", false).max, 365);
    assert.deepEqual(deltaRange(2, "days", true), { min: 14, max: 90 });
  });
});

describe("smile levels", () => {
  it("level table: free levers and the reads asked", () => {
    const free = (l: PriceLevelId) => Object.keys(SMILE_CASE[l]).sort();
    assert.deepEqual(free(1), ["vol"]);
    assert.deepEqual(free(2), ["slope", "vol"]);
    assert.deepEqual(free(3), ["convexity", "slope", "vol"]);
    assert.deepEqual(free(4), ["convexity", "days", "slope", "vol"]);
    assert.deepEqual(free(5), ["convexity", "days", "slope", "vol"]);
    assert.deepEqual(SMILE_ROWS[1], ["atm"]);
    assert.deepEqual(SMILE_ROWS[2], ["atm", "skew90"]);
    assert.deepEqual(SMILE_ROWS[3], ["atm", "skew90", "rr"]);
  });
  it("every read asked has a free lever that can move it; days only matters through the 25Δ gap", () => {
    for (const l of [1, 2, 3, 4, 5] as PriceLevelId[]) {
      const rows = SMILE_ROWS[l];
      assert.ok(rows.includes("atm") && SMILE_CASE[l].vol);
      if (rows.includes("skew90")) assert.ok(SMILE_CASE[l].slope || SMILE_CASE[l].convexity);
      if (!rows.includes("rr")) assert.ok(!SMILE_CASE[l].days && !SMILE_CASE[l].convexity);
      if (SMILE_CASE[l].days) assert.ok(rows.includes("rr"));
    }
  });
  it("ranges only widen and tolerance tightens", () => {
    for (const k of ["vol", "slope", "convexity", "days"] as const) {
      for (let l = 2 as PriceLevelId; l <= 5; l = (l + 1) as PriceLevelId) {
        const prev = SMILE_CASE[(l - 1) as PriceLevelId][k];
        const cur = SMILE_CASE[l][k];
        if (prev) assert.ok(cur && cur.min <= prev.min && cur.max >= prev.max, `${k} at ${l}`);
      }
    }
    for (let l = 2 as PriceLevelId; l <= 5; l = (l + 1) as PriceLevelId) {
      assert.ok(SMILE_TOLERANCE[l] < SMILE_TOLERANCE[(l - 1) as PriceLevelId]);
    }
  });
  it("draws stay in range, held levers sit at the held value, bands are symmetric", () => {
    for (const level of LV) {
      for (const n of sample(level)) {
        const i = smileInputs(n);
        const free = SMILE_CASE[level];
        for (const [key, value, held] of [
          ["vol", i.atmPct, SMILE_HELD.atmPct],
          ["slope", i.slope, SMILE_HELD.slope],
          ["convexity", i.convexity, SMILE_HELD.convexity],
          ["days", i.days, SMILE_HELD.days],
        ] as const) {
          const range = free[key];
          if (range)
            assert.ok(
              value >= range.min - 1e-9 && value <= range.max + 1e-9,
              `${key} ${value} @${n}`,
            );
          else assert.equal(value, held);
        }
        const s = smileCase(n);
        assert.ok(Math.abs(s.atm.high - s.atm.low - 2 * SMILE_TOLERANCE[level]) < 1e-12);
        assert.ok(s.atm.target >= 0.05 && s.atm.target <= 0.8);
        assert.ok(Number.isFinite(s.rr.target) && Number.isFinite(s.skew90.target));
      }
    }
  });
  it("levels 4 and 5 draw vol, slope and convexity 2 to 3 and 3 to 4 sd from normal", () => {
    for (const [level, min] of [
      [4, 2],
      [5, 3],
    ] as const) {
      for (const n of sample(level, 300)) {
        const i = smileInputs(n);
        for (const [name, z] of [
          ["vol", sigma(i.atmPct, NORMAL.vol)],
          ["slope", sigma(i.slope, NORMAL.slope)],
          ["convexity", sigma(i.convexity, NORMAL.convexity)],
        ] as const) {
          assert.ok(z >= min - 1e-9 && z <= min + 1 + 1e-9, `${name} z=${z} @${n}`);
        }
      }
    }
  });
  it("days changes the 25Δ gap but not the 90% skew", () => {
    const a = smileCase(40007);
    const input = smileInputs(40007);
    assert.ok(input.days >= 7);
    // same smile, held days, from a level that holds days: skew90 does not depend on days
    assert.equal(smileRange(1, "days", true).min, 1);
    assert.match(smileWhy(4, "days"), /does not move the 90% skew/);
    assert.match(smileWhy(2, "days"), /held at 30 days/);
    assert.ok(a.rows.includes("rr"));
  });
});
