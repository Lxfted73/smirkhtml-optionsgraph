import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { discount, forwardPrice, quoteAt, smileVol } from "./black76.ts";
import { INTRO_EXAMPLE, introSnapshot, payoffAtExpiry } from "./intro-examples.ts";

describe("Intro worked examples", () => {
  it("are computed from Black-76, not invented", () => {
    const x = introSnapshot();
    const time = INTRO_EXAMPLE.days / 365;
    const rate = INTRO_EXAMPLE.ratePct / 100;
    const dividend = INTRO_EXAMPLE.divPct / 100;
    const vol = INTRO_EXAMPLE.volPct / 100;
    const forward = forwardPrice(INTRO_EXAMPLE.spot, rate, dividend, time);
    const quote = quoteAt(forward, forward, time, rate, dividend, vol);
    assert.equal(x.forward, forward);
    assert.equal(x.call, quote.call);
    assert.equal(x.put, quote.put);
    assert.equal(x.forwardCallDelta, quote.forwardCallDelta);
    assert.equal(x.df, discount(rate, time));
    assert.ok(Math.abs(x.moveOverLifePct - vol * Math.sqrt(time) * 100) < 1e-12);
    const k = Math.log(0.9);
    assert.ok(Math.abs(x.downLogMoneyness - k) < 1e-12);
    assert.ok(
      Math.abs(
        x.downVolPct - smileVol(x.downLogMoneyness, vol, INTRO_EXAMPLE.slope, INTRO_EXAMPLE.convexity) * 100,
      ) < 1e-12,
    );
  });

  it("hockey-stick payoffs are max(ST−K, 0) and max(K−ST, 0)", () => {
    assert.equal(payoffAtExpiry(110, 100, "call"), 10);
    assert.equal(payoffAtExpiry(90, 100, "call"), 0);
    assert.equal(payoffAtExpiry(90, 100, "put"), 10);
    assert.equal(payoffAtExpiry(110, 100, "put"), 0);
  });
});
