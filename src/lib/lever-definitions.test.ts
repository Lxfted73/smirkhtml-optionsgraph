import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { LEVER_DEFINITIONS, type LeverId } from "./lever-definitions.ts";

const IDS: LeverId[] = ["spot", "strike", "days", "rate", "div", "vol", "slope", "convexity"];

describe("lever definitions", () => {
  it("has a complete definition for every lever", () => {
    assert.deepEqual(Object.keys(LEVER_DEFINITIONS).sort(), [...IDS].sort());
    for (const id of IDS) {
      const d = LEVER_DEFINITIONS[id];
      for (const field of ["term", "definition", "units", "role"] as const) {
        assert.ok(d[field].trim().length > 10, `${id}.${field}`);
      }
    }
  });

  it("states units and the role in the formula for the carry and vol levers", () => {
    assert.match(LEVER_DEFINITIONS.spot.role, /F = S·exp\(\(r−q\)T\)/);
    assert.match(LEVER_DEFINITIONS.rate.role, /exp\(rT\)/);
    assert.match(LEVER_DEFINITIONS.div.role, /exp\(−qT\)/);
    assert.match(LEVER_DEFINITIONS.days.units, /365/);
    assert.match(LEVER_DEFINITIONS.vol.role, /σ√T/);
  });

  it("does not teach the wrong move about the rate", () => {
    const rate = LEVER_DEFINITIONS.rate.role;
    assert.match(rate, /cancel/);
    assert.ok(!/higher rate (makes|raises) (the )?(fee|call|option)/i.test(rate));
    assert.ok(!/in the money/i.test(LEVER_DEFINITIONS.spot.role));
  });

  it("every slider on every page names its lever", () => {
    const dir = new URL("../routes/", import.meta.url);
    let sliders = 0;
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
      const src = readFileSync(new URL(file, dir), "utf8");
      for (const m of src.matchAll(/<SliderField\b[\s\S]*?(?:\/>)/g)) {
        sliders++;
        const id = /definition="(\w+)"/.exec(m[0])?.[1];
        assert.ok(id && id in LEVER_DEFINITIONS, `${file}: slider without a known definition: ${m[0].slice(0, 60)}`);
      }
    }
    assert.equal(sliders, 5 + 4 + 3 + 3 + 1);
  });

  it("every page's guide has a purpose section", () => {
    const dir = new URL("../routes/", import.meta.url);
    for (const file of ["index", "price", "delta", "smile", "probe"]) {
      const src = readFileSync(new URL(`${file}.tsx`, dir), "utf8");
      assert.match(src, /<Guide\s+purpose=\{\[/, file);
    }
  });
});
