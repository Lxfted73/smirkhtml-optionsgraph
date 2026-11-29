import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { typeChartLit } from "./chart-lit.ts";

describe("typeChartLit", () => {
  const inside = { caseOn: true, typed: true, hasGuess: true, dirty: false, inside: true };

  it("lights only in Type mode after an inside submit that is still clean", () => {
    assert.equal(typeChartLit(inside), true);
  });

  it("stays off in slider mode, before the first submit, when dirty, or when outside", () => {
    assert.equal(typeChartLit({ ...inside, typed: false }), false);
    assert.equal(typeChartLit({ ...inside, hasGuess: false }), false);
    assert.equal(typeChartLit({ ...inside, dirty: true }), false);
    assert.equal(typeChartLit({ ...inside, inside: false }), false);
    assert.equal(typeChartLit({ ...inside, caseOn: false }), false);
  });
});
