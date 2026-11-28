import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CASE_PAGES,
  SCHEMA_ID,
  arbitrageProblems,
  fitsLevel,
  generate,
  levelForReal,
  syntheticRecord,
  validateFile,
  validateRecord,
  type CaseRecord,
} from "./case-schema.ts";
import { CASE_LEVELS, levelOfCase } from "./case-number.ts";

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../docs/examples/${name}`, import.meta.url), "utf8"));

describe("synthetic records", () => {
  it("every page and level: number -> level -> same case, and it validates", () => {
    for (const page of CASE_PAGES) {
      for (const level of CASE_LEVELS) {
        for (let i = 0; i < 40; i++) {
          const n = level * 10000 + i * 211;
          const rec = syntheticRecord(page, n);
          assert.equal(rec.level, level);
          assert.equal(levelOfCase(n), level);
          assert.deepEqual(validateRecord(rec), [], `${page} ${n}`);
          // through JSON and back: the same case
          const again = JSON.parse(JSON.stringify(rec)) as CaseRecord;
          assert.deepEqual(validateRecord(again), []);
          assert.deepEqual(generate(page, n), rec.inputs);
          assert.ok(fitsLevel(page, level, rec.inputs), `${page} ${n} sits inside its own level`);
        }
      }
    }
  });
  it("rejects tampering", () => {
    const rec = syntheticRecord("delta", 30421);
    assert.ok(
      validateRecord({ ...rec, level: 4 }).some((e) => /does not match caseNumber/.test(e)),
    );
    assert.ok(validateRecord({ ...rec, caseNumber: 60000 }).some((e) => /10000 to 59999/.test(e)));
    assert.ok(validateRecord({ ...rec, inputs: { ...rec.inputs, days: 33 } }).length > 0);
    assert.ok(
      validateRecord({ ...rec, inputs: { ...rec.inputs, days: 999 } }).some((e) =>
        /open travel/.test(e),
      ),
    );
    assert.ok(
      validateRecord({ ...rec, target: { putStrikeOverForward: 0.5 } }).some((e) =>
        /target/.test(e),
      ),
    );
    assert.ok(
      validateRecord({ ...rec, inputs: { days: 32, atmPct: 37 } as never }).some((e) =>
        /exactly/.test(e),
      ),
    );
  });
  it("the shipped example validates", () => {
    assert.deepEqual(validateFile(read("case-synthetic-example.json")), []);
  });
  it("the shipped sector-profile cases validate and match the generator", () => {
    const file = read("sector-cases.json");
    assert.deepEqual(validateFile(file), []);
    const sectors = new Set((file.cases as { profile: string }[]).map((c) => c.profile));
    assert.equal(file.cases.length, 14);
    assert.equal(sectors.size, 7);
    for (const rec of file.cases as { profile: string; origin: string }[]) {
      assert.equal(rec.origin, "synthetic");
      assert.match(rec.profile, /^sector:/);
    }
  });
});

describe("real records", () => {
  const real = read("case-real-example.json").cases[0] as CaseRecord;
  it("the shipped example validates", () => {
    assert.deepEqual(validateFile(read("case-real-example.json")), []);
  });
  it("level is the lowest level the levers fit, raised by tails", () => {
    assert.equal(levelForReal("delta", { days: 30, atmPct: 22, slope: -0.45 }), 1);
    assert.equal(levelForReal("delta", { days: 30, atmPct: 30, slope: -0.45 }), 1);
    assert.equal(levelForReal("delta", { days: 45, atmPct: 30, slope: -0.45 }), 2);
    assert.equal(levelForReal("delta", real.inputs), 3);
    // vol 36 is 2.2 sd above 25: raised to level 4
    assert.equal(levelForReal("delta", { days: 45, atmPct: 36, slope: -0.5 }), 4);
    // vol 41 is 3.2 sd: level 5
    assert.equal(levelForReal("delta", { days: 45, atmPct: 41, slope: -0.5 }), 5);
    // days 400 fits nothing
    assert.equal(levelForReal("delta", { days: 400, atmPct: 22, slope: -0.45 }), null);
    // forward holds spot at 100 at every level
    assert.equal(levelForReal("forward", { spot: 120, days: 30, ratePct: 4, divPct: 1.5 }), null);
  });
  it("rejects missing sources, a wrong level, and prices outside no-arbitrage bounds", () => {
    assert.ok(
      validateRecord({ ...real, real: { ...real.real!, sourceUrls: [] } }).some((e) =>
        /sourceUrls/.test(e),
      ),
    );
    assert.ok(
      validateRecord({ ...real, real: { ...real.real!, fields: {} } }).some((e) =>
        /fields/.test(e),
      ),
    );
    assert.ok(
      validateRecord({ ...real, level: 2, caseNumber: 29001 }).some((e) =>
        /level should be 3/.test(e),
      ),
    );
    assert.ok(
      validateRecord({ ...real, origin: "real", real: undefined }).some((e) =>
        /real block/.test(e),
      ),
    );
    const tail: CaseRecord = { ...real, inputs: { ...real.inputs, atmPct: 41 } };
    tail.target = { putStrikeOverForward: 0 };
    assert.ok(
      validateRecord({ ...tail, level: 5, caseNumber: 59001 }).some((e) => /event/.test(e)),
    );
    const bad = arbitrageProblems({ ...real.real!.raw, bid: 95, ask: 96 });
    assert.ok(bad.some((e) => /upper bound/.test(e)));
    const low = arbitrageProblems({
      ...real.real!.raw,
      side: "call",
      strike: 50,
      bid: 0.1,
      ask: 0.12,
    });
    assert.ok(low.some((e) => /lower bound/.test(e)));
    assert.deepEqual(arbitrageProblems(real.real!.raw), []);
  });
  it("file checks: schema id and duplicates", () => {
    const rec = syntheticRecord("price", 20077);
    assert.ok(validateFile({ schema: "x", cases: [rec] }).length > 0);
    assert.ok(
      validateFile({ schema: SCHEMA_ID, cases: [rec, rec] }).some((p) =>
        p.errors.some((e) => /duplicate/.test(e)),
      ),
    );
  });
});
