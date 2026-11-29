import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { deltaStrikes, forwardPrice, quoteAt, smileVol } from "./black76.ts";
import {
  CALL_DELTAS,
  SNAP_RANGE,
  deltaSnapTargets,
  isOnTarget,
  putCallDeltaIdentityHolds,
  snapProbePct,
  strikeForCallDelta,
  visibleSnapTargets,
} from "./delta-snap.ts";

const ordinary = {
  forward: forwardPrice(100, 0.04, 0.015, 30 / 365),
  time: 30 / 365,
  atm: 0.22,
  slope: -0.45,
  convexity: 0.35,
};

describe("delta snap", () => {
  it("finds call-delta strikes that match quoteAt, including ITM (75Δ and 90Δ)", () => {
    for (const d of CALL_DELTAS) {
      const strike = strikeForCallDelta(d, ordinary);
      const vol = smileVol(Math.log(strike / ordinary.forward), ordinary.atm, ordinary.slope, ordinary.convexity);
      const q = quoteAt(ordinary.forward, strike, ordinary.time, 0.04, 0.015, vol);
      assert.ok(Math.abs(q.forwardCallDelta - d) < 1e-4, `${d}: got ${q.forwardCallDelta}`);
      assert.ok(Math.abs(q.forwardPutDelta - (d - 1)) < 1e-4, `${d} put: got ${q.forwardPutDelta}`);
    }
  });

  it("agrees with the existing 25Δ solvers: 25Δ call, and 25Δ put = 75Δ call", () => {
    const marks = deltaStrikes(ordinary.forward, ordinary.time, ordinary.atm, ordinary.slope, ordinary.convexity, 0.25);
    const call25 = strikeForCallDelta(0.25, ordinary);
    const call75 = strikeForCallDelta(0.75, ordinary);
    assert.ok(Math.abs(call25 - marks.callStrike) / ordinary.forward < 1e-6);
    assert.ok(Math.abs(call75 - marks.putStrike) / ordinary.forward < 1e-6);
    assert.ok(putCallDeltaIdentityHolds(ordinary, 0.25));
    assert.ok(putCallDeltaIdentityHolds(ordinary, 0.1));
  });

  it("treats ATM as K = F, which is not exactly 50Δ", () => {
    const targets = deltaSnapTargets(ordinary);
    const atm = targets.find((t) => t.id === "atm")!;
    const d50 = targets.find((t) => t.id === "call-50")!;
    assert.equal(atm.probePct, 100);
    assert.equal(atm.strike, ordinary.forward);
    assert.ok(Math.abs(d50.probePct - 100) > 0.05, `50Δ at ${d50.probePct}, ATM at 100`);
  });

  it("snaps only within the window, and never when snapping is off", () => {
    const targets = visibleSnapTargets(ordinary);
    const atm = targets.find((t) => t.id === "atm")!;
    const near = snapProbePct(atm.probePct + 0.02, targets, true);
    assert.equal(near.target?.id, "atm");
    assert.equal(near.probePct, atm.probePct);
    const far = snapProbePct(108, targets, true);
    assert.ok(!far.target || far.target.id !== "atm" || Math.abs(108 - atm.probePct) < 2);
    const off = snapProbePct(100.8, targets, false);
    assert.equal(off.target, null);
    assert.equal(off.probePct, 100.8);
  });

  it("does not snap past the midpoint when two targets are close", () => {
    const a = { id: "a", label: "A", callDelta: 0.5, putDelta: -0.5, strike: 100, probePct: 100 };
    const b = { id: "b", label: "B", callDelta: 0.25, putDelta: -0.75, strike: 102, probePct: 102 };
    const mid = snapProbePct(101, [a, b], true);
    assert.equal(mid.target, null);
    assert.equal(mid.probePct, 101);
    const close = snapProbePct(100.3, [a, b], true);
    assert.equal(close.target?.id, "a");
  });

  it("clips free values to the 70–130 inspection range", () => {
    const targets = visibleSnapTargets(ordinary);
    const low = snapProbePct(40, targets, false);
    const high = snapProbePct(180, targets, false);
    assert.equal(low.probePct, SNAP_RANGE.min);
    assert.equal(high.probePct, SNAP_RANGE.max);
    for (const t of targets) {
      assert.ok(t.probePct >= SNAP_RANGE.min && t.probePct <= SNAP_RANGE.max);
    }
  });
});
