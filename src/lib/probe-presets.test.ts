import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DELTA_PRESETS } from "./delta-presets.ts";
import { PROBE_PRESETS, probePresetInOpenTravel } from "./probe-presets.ts";

describe("probe presets", () => {
  it("reuses six Delta teaching setups and sits inside open travel", () => {
    assert.equal(PROBE_PRESETS.length, 6);
    for (const preset of PROBE_PRESETS) {
      const src = DELTA_PRESETS.find((p) => p.id === preset.id);
      assert.ok(src, preset.id);
      assert.equal(preset.name, src!.name);
      assert.equal(preset.days, src!.days);
      assert.equal(preset.atmPct, src!.atmPct);
      assert.equal(preset.slope, src!.slope);
      assert.equal(preset.probePct, src!.probePct);
      assert.ok(probePresetInOpenTravel(preset), preset.id);
      assert.match(preset.description, /illustrative|Illustrative|teaching/i);
    }
  });
});
