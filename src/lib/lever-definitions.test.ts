import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { LEVER_DEFINITIONS, LEVER_MEANING, type LeverId } from "./lever-definitions.ts";

const IDS: LeverId[] = ["spot", "strike", "days", "rate", "div", "vol", "slope", "convexity"];

describe("lever definitions", () => {
  it("has a complete definition for every lever", () => {
    assert.deepEqual(Object.keys(LEVER_DEFINITIONS).sort(), [...IDS].sort());
    for (const id of IDS) {
      const d = LEVER_DEFINITIONS[id];
      for (const field of ["term", "variable", "definition", "units", "role", "trend"] as const) {
        assert.ok(d[field].trim().length > 8, `${id}.${field}`);
      }
      assert.match(d.trend, /[↑↓→]/, `${id}.trend needs a direction arrow`);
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
        assert.ok(
          id && id in LEVER_DEFINITIONS,
          `${file}: slider without a known definition: ${m[0].slice(0, 60)}`,
        );
      }
    }
    assert.equal(sliders, 4 + 6 + 4 + 4 + 5 + 2 + 2); // … + Book (vega-limit strike and days)
  });

  it("defines a lever as a changeable input value in the page's equation", () => {
    assert.match(LEVER_MEANING, /changeable input value in the page’s equation/);
    assert.match(LEVER_MEANING, /one variable of the formula/);
    const ui = readFileSync(new URL("../components/desk-ui.tsx", import.meta.url), "utf8");
    assert.match(ui, /LEVER_MEANING/);
    assert.match(ui, /A changeable input value in this page’s equation\. This lever is/);
    assert.match(ui, />Trend</);
    assert.match(ui, /def\.trend/);
  });

  it("every page's guide has a purpose section", () => {
    const dir = new URL("../routes/", import.meta.url);
    for (const file of ["index", "price", "delta", "smile", "greeks", "iv"]) {
      const src = readFileSync(new URL(`${file}.tsx`, dir), "utf8");
      assert.match(src, /<Guide\s+purpose=\{\[/, file);
    }
  });

  it("labels α as slope and β as curvature, and does not describe them as ln(K/F)", () => {
    assert.equal(LEVER_DEFINITIONS.slope.term, "α (slope)");
    assert.equal(LEVER_DEFINITIONS.convexity.term, "β (curvature)");
    assert.match(LEVER_DEFINITIONS.slope.definition, /k = ln\(K\/F\)/);
    assert.match(LEVER_DEFINITIONS.convexity.definition, /k = ln\(K\/F\)/);
    assert.ok(!/^[^k]*ln\(K\/F\)/.test(LEVER_DEFINITIONS.slope.term));
    assert.ok(!/α is k|α is ln|α,?[ =]+ln/i.test(Object.values(LEVER_DEFINITIONS.slope).join(" ")));
    assert.ok(!/β is k|β is ln|β,?[ =]+ln/i.test(Object.values(LEVER_DEFINITIONS.convexity).join(" ")));
  });
});
