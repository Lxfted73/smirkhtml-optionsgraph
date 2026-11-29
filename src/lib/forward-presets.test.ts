import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FORWARD_OPEN } from "./case-ranges.ts";
import {
  FORWARD_PRESETS,
  forwardCarryDirection,
  forwardPresetInOpenRange,
} from "./forward-presets.ts";

describe("Forward teaching presets", () => {
  it("has a small named set, each inside open ranges, with a direction that matches r − q", () => {
    assert.ok(FORWARD_PRESETS.length >= 6 && FORWARD_PRESETS.length <= 10);
    const ids = new Set<string>();
    for (const preset of FORWARD_PRESETS) {
      assert.ok(!ids.has(preset.id), `duplicate id ${preset.id}`);
      ids.add(preset.id);
      assert.ok(preset.name.trim().length > 0, preset.id);
      assert.ok(preset.description.length > 40, preset.id);
      assert.ok(forwardPresetInOpenRange(preset), `${preset.id} outside open travel`);
      assert.ok(preset.spot >= FORWARD_OPEN.spot.min && preset.spot <= FORWARD_OPEN.spot.max);
      const sign = forwardCarryDirection(preset.ratePct, preset.divPct);
      assert.equal(
        preset.direction,
        sign,
        `${preset.id}: direction ${preset.direction} vs r−q ${sign}`,
      );
      if (preset.direction === "above") assert.match(preset.description, /above spot/i);
      if (preset.direction === "below") assert.match(preset.description, /below spot/i);
      if (preset.direction === "at") assert.match(preset.description, /\b(on|at) spot\b/i);
    }
  });
});
