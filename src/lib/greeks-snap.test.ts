import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { forwardPrice, greeksAt, smileVol } from "./black76.ts";
import {
  displayedSpotDeltaDiffers,
  isOnTarget,
  snapProbePct,
  snapTargetsInRange,
  visibleSnapTargets,
} from "./delta-snap.ts";

const smirk = (days: number, div = 0.015, atm = 0.22) => {
  const time = days / 365;
  const forward = forwardPrice(100, 0.04, div, time);
  return {
    forward,
    time,
    atm,
    slope: -0.45,
    convexity: 0.35,
    rate: 0.04,
    dividend: div,
    days,
  };
};

describe("probe snap", () => {
  it("reuses the Delta snap helper: ATM plus 10/25/50/75/90 call deltas", () => {
    const input = smirk(30);
    const targets = visibleSnapTargets(input);
    assert.deepEqual(
      targets.map((t) => t.id),
      ["call-90", "call-75", "atm", "call-50", "call-25", "call-10"],
    );
    const atm = targets.find((t) => t.id === "atm")!;
    assert.equal(atm.probePct, 100);
    assert.equal(atm.strike, input.forward);
  });

  it("snaps the inspection strike inside a ~2% window and leaves other values free", () => {
    const targets = visibleSnapTargets(smirk(30));
    const d25 = targets.find((t) => t.id === "call-25")!;
    // ATM and 50Δ sit ~0.2% of F apart, so the shared window shrinks to ~0.1.
    const hit = snapProbePct(d25.probePct + 0.05, targets, true);
    assert.equal(hit.target?.id, "call-25");
    assert.equal(hit.probePct, d25.probePct);
    const miss = snapProbePct(d25.probePct + 0.8, targets, true);
    assert.equal(miss.target, null);
    const off = snapProbePct(d25.probePct + 0.05, targets, false);
    assert.equal(off.target, null);
    assert.ok(Math.abs(off.probePct - (d25.probePct + 0.05)) < 1e-12);
  });

  it("hides chips that sit outside Greeks case travel (80–120% of F)", () => {
    // A one-year 22% smile puts the 10Δ call a little past 120% of F.
    const input = smirk(365);
    const open = visibleSnapTargets(input);
    const cased = snapTargetsInRange(open, { min: 80, max: 120 });
    const ten = open.find((t) => t.id === "call-10");
    assert.ok(ten, "10Δ should exist on the open 70–130 chart");
    assert.ok(ten!.probePct > 120, `10Δ at ${ten!.probePct}, expected outside 120`);
    assert.equal(
      cased.find((t) => t.id === "call-10"),
      undefined,
    );
    assert.ok(cased.find((t) => t.id === "atm"));
  });

  it("keeps a locked 25Δ snap on that strike as measured by isOnTarget", () => {
    const targets = visibleSnapTargets(smirk(30));
    const d25 = targets.find((t) => t.id === "call-25")!;
    assert.ok(isOnTarget(d25.probePct, d25));
    assert.ok(!isOnTarget(d25.probePct + 0.2, d25));
  });

  it("shows a spot-delta mismatch only when the 3-decimal Delta row would not match the tick", () => {
    const short = smirk(30);
    const long = smirk(180);
    for (const input of [short, long]) {
      const d25 = visibleSnapTargets(input).find((t) => t.id === "call-25")!;
      const vol = smileVol(
        Math.log(d25.strike / input.forward),
        input.atm,
        input.slope,
        input.convexity,
      );
      const spot = greeksAt(100, d25.strike, input.time, input.rate, input.dividend, vol).callDelta;
      const differs = displayedSpotDeltaDiffers(spot, 0.25);
      if (input.days === 30) {
        assert.equal(Number(spot.toFixed(3)), 0.25);
        assert.equal(differs, false);
      } else {
        assert.notEqual(Number(spot.toFixed(3)), 0.25);
        assert.equal(differs, true);
        assert.ok(spot < 0.25);
      }
    }
  });
});
