import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { endInsidePulse, INSIDE_PULSE_MS, stepInsidePulse } from "./inside-pulse.ts";

const idle = { entered: false, pulse: false };

describe("stepInsidePulse", () => {
  it("pulses once on first entry and stays quiet while you remain inside", () => {
    const entered = stepInsidePulse(idle, { inside: true });
    assert.deepEqual(entered, { entered: true, pulse: true });
    const held = stepInsidePulse(endInsidePulse(entered), { inside: true });
    assert.deepEqual(held, { entered: true, pulse: false });
    assert.equal(INSIDE_PULSE_MS, 400);
  });

  it("can pulse again after leaving the band, and a new case clears a live pulse", () => {
    const entered = stepInsidePulse(idle, { inside: true });
    const left = stepInsidePulse(entered, { inside: false });
    assert.deepEqual(left, idle);
    assert.deepEqual(stepInsidePulse(left, { inside: true }), { entered: true, pulse: true });
    assert.deepEqual(stepInsidePulse(entered, { inside: true, reset: true }), idle);
  });
});
