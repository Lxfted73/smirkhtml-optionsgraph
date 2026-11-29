import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DELTA_PRESETS } from "./delta-presets.ts";
import { GREEKS_PRESETS, greeksPresetInOpenTravel } from "./greeks-presets.ts";

describe("probe presets", () => {
  it("reuses six Delta teaching setups and sits inside open travel", () => {
    assert.equal(GREEKS_PRESETS.length, 6);
    for (const preset of GREEKS_PRESETS) {
      const src = DELTA_PRESETS.find((p) => p.id === preset.id);
      assert.ok(src, preset.id);
      assert.equal(preset.name, src!.name);
      assert.equal(preset.days, src!.days);
      assert.equal(preset.atmPct, src!.atmPct);
      assert.equal(preset.slope, src!.slope);
      assert.equal(preset.probePct, src!.probePct);
      assert.ok(greeksPresetInOpenTravel(preset), preset.id);
      assert.match(preset.description, /illustrative|Illustrative|teaching/i);
    }
  });
});
