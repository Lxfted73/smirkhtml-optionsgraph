import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ivCoarseMessage, ivGuessMessage, ivGuessMiss, modeFromSearch, searchWithMode } from "./iv-type.ts";

describe("IV type mode", () => {
  it("reads and writes ?mode=type without dropping ?case=", () => {
    assert.equal(modeFromSearch(""), "slide");
    assert.equal(modeFromSearch("?case=30420"), "slide");
    assert.equal(modeFromSearch("?mode=type"), "type");
    assert.equal(modeFromSearch("?case=30420&mode=type"), "type");
    assert.equal(modeFromSearch("?mode=slide"), "slide");
    assert.equal(searchWithMode("", "type"), "?mode=type");
    assert.equal(searchWithMode("?case=30420", "type"), "?case=30420&mode=type");
    assert.equal(searchWithMode("?case=30420&mode=type", "slide"), "?case=30420");
    assert.equal(searchWithMode("?mode=type", "slide"), "");
  });

  it("reports a signed miss in vol points and dollars, matching the teaching example", () => {
    const miss = ivGuessMiss(22, 25.2, 2.1, 2.51);
    assert.ok(Math.abs(miss.volPts - -3.2) < 1e-9);
    assert.ok(Math.abs(miss.price - -0.41) < 1e-9);
    assert.equal(ivGuessMessage(miss, false), "Too low by 3.2 vol pts ($0.41)");
    const high = ivGuessMiss(28.4, 25.2, 2.92, 2.51);
    assert.equal(ivGuessMessage(high, false), "Too high by 3.2 vol pts ($0.41)");
  });

  it("says Inside when the price is in the band, and Exact-ish when vol is on the true value", () => {
    const close = ivGuessMiss(25.0, 25.2, 2.49, 2.51);
    assert.equal(ivGuessMessage(close, true), "Inside. Low by 0.2 vol pts ($0.02)");
    const exact = ivGuessMiss(25.2, 25.2, 2.51, 2.51);
    assert.equal(ivGuessMessage(exact, true), "Inside.");
  });

  it("L1 and L2 give only a direction and a bucket, with no numbers", () => {
    const aLot = ivGuessMiss(18, 25, 1, 2);
    const aBit = ivGuessMiss(22, 25, 1.6, 2);
    const close = ivGuessMiss(24.4, 25, 1.9, 2);
    const highBit = ivGuessMiss(28, 25, 2.4, 2);
    const atFive = ivGuessMiss(20, 25, 1.4, 2);
    const justOverFive = ivGuessMiss(19.9, 25, 1.3, 2);
    for (const level of [1, 2]) {
      const tone = { level, caseOn: true };
      assert.equal(ivGuessMessage(aLot, false, tone), "Too low — a lot");
      assert.equal(ivGuessMessage(aBit, false, tone), "Too low — a bit");
      assert.equal(ivGuessMessage(close, false, tone), "Too low — very close");
      assert.equal(ivGuessMessage(highBit, false, tone), "Too high — a bit");
      assert.equal(ivGuessMessage(atFive, false, tone), "Too low — a bit");
      assert.equal(ivGuessMessage(justOverFive, false, tone), "Too low — a lot");
      assert.equal(ivGuessMessage(close, true, tone), "Inside.");
      assert.ok(!/\d/.test(ivCoarseMessage(aLot, false)));
    }
  });

  it("L3 and up, and free practice, keep the exact signed miss", () => {
    const miss = ivGuessMiss(22, 25.2, 2.1, 2.51);
    const exact = "Too low by 3.2 vol pts ($0.41)";
    assert.equal(ivGuessMessage(miss, false, { level: 3, caseOn: true }), exact);
    assert.equal(ivGuessMessage(miss, false, { level: 5, caseOn: true }), exact);
    assert.equal(ivGuessMessage(miss, false, { level: 1, caseOn: false }), exact);
    assert.equal(ivGuessMessage(miss, false, { level: 2 }), exact);
  });
});
