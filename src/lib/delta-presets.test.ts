import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DELTA_OPEN } from "./case-ranges.ts";
import {
  DELTA_PRESETS,
  deltaPresetInOpenRange,
  deltaPresetLine,
  deltaPresetQuote,
} from "./delta-presets.ts";

describe("Delta teaching presets", () => {
  it("has a small named set, each inside open ranges, with a short description", () => {
    assert.ok(DELTA_PRESETS.length >= 6 && DELTA_PRESETS.length <= 10);
    const ids = new Set<string>();
    for (const preset of DELTA_PRESETS) {
      assert.ok(!ids.has(preset.id), `duplicate id ${preset.id}`);
      ids.add(preset.id);
      assert.ok(preset.name.trim().length > 0, preset.id);
      assert.ok(preset.description.length > 40, preset.id);
      assert.ok(deltaPresetInOpenRange(preset), `${preset.id} outside open travel`);
      assert.ok(preset.atmPct >= DELTA_OPEN.vol.min && preset.atmPct <= DELTA_OPEN.vol.max);
    }
  });

  it("computes the dollar line from Black-76, not invented numbers", () => {
    for (const preset of DELTA_PRESETS) {
      const { quote } = deltaPresetQuote(preset);
      const facts = deltaPresetLine(preset);
      const expected = preset.read === "put-25d" ? quote.spotPutDelta : quote.spotCallDelta;
      assert.ok(Math.abs(facts.spotDelta - expected) < 1e-12, preset.id);
      assert.match(facts.line, /if the stock rises \$1/);
      assert.match(facts.line, /Hedge 100 contracts/);
      assert.match(facts.line, /chance of finishing in the money/);
      const shown = facts.line.match(/delta is (-?[0-9.]+)/);
      assert.ok(shown, preset.id);
      assert.ok(Math.abs(Number(shown[1]) - Number(expected.toFixed(2))) < 1e-9, preset.id);
    }
    const put = DELTA_PRESETS.find((p) => p.id === "put-25d");
    assert.ok(put);
    const line = deltaPresetLine(put);
    assert.equal(line.kind, "put");
    assert.ok(Math.abs(Math.abs(line.spotDelta) - 0.25) < 0.03, "25d put spot delta near 0.25");
    assert.match(line.line, /Smile page/);
    const deep = deltaPresetLine(DELTA_PRESETS.find((p) => p.id === "deep-itm-call")!);
    const otm = deltaPresetLine(DELTA_PRESETS.find((p) => p.id === "otm-lottery")!);
    assert.ok(deep.spotDelta > otm.spotDelta);
  });
});
