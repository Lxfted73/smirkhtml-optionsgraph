import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PARITY_EXAMPLE,
  PARITY_EXAMPLE_GAP,
  callMoneyness,
  discountFactor,
  logMoneyness,
  moneynessCaption,
  parityGap,
  putMoneyness,
} from "./moneyness.ts";

describe("moneyness", () => {
  it("classifies calls and puts versus the forward", () => {
    assert.equal(callMoneyness(100, 100), "ATM");
    assert.equal(putMoneyness(100, 100), "ATM");
    assert.equal(callMoneyness(90, 100), "ITM");
    assert.equal(putMoneyness(90, 100), "OTM");
    assert.equal(callMoneyness(110, 100), "OTM");
    assert.equal(putMoneyness(110, 100), "ITM");
  });

  it("computes Black-76 parity from the identity, not a made-up dollar", () => {
    const time = PARITY_EXAMPLE.days / 365;
    const expected =
      discountFactor(PARITY_EXAMPLE.rate, time) * (PARITY_EXAMPLE.forward - PARITY_EXAMPLE.strike);
    assert.ok(Math.abs(PARITY_EXAMPLE_GAP - expected) < 1e-12);
    assert.equal(
      parityGap(PARITY_EXAMPLE.forward, PARITY_EXAMPLE.strike, PARITY_EXAMPLE.rate, time),
      expected,
    );
    assert.ok(PARITY_EXAMPLE_GAP > 9.9 && PARITY_EXAMPLE_GAP < 10);
  });

  it("uses a $100 / $90 teaching example in the caption helpers", () => {
    assert.match(moneynessCaption(100, 100), /at the money/i);
    assert.match(moneynessCaption(90, 100), /in the money/);
    assert.match(moneynessCaption(110, 100), /out of the money/);
    assert.equal(logMoneyness(100, 100), 0);
    assert.ok(logMoneyness(90, 100) < 0);
    assert.ok(logMoneyness(110, 100) > 0);
  });
});
