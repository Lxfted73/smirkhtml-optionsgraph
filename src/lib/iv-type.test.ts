import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ivGuessMessage, ivGuessMiss, modeFromSearch, searchWithMode } from "./iv-type.ts";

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
});
