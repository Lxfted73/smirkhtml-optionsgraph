import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PRICE_OPEN, PROBE_TRAVEL } from "./case-ranges.ts";
import { PRICE_PRESETS, pricePresetInOpenRange } from "./price-presets.ts";

describe("Price teaching presets", () => {
  it("has a small named set, each inside open ranges, with a short description", () => {
    assert.ok(PRICE_PRESETS.length >= 6 && PRICE_PRESETS.length <= 10);
    const ids = new Set<string>();
    for (const preset of PRICE_PRESETS) {
      assert.ok(!ids.has(preset.id), `duplicate id ${preset.id}`);
      ids.add(preset.id);
      assert.ok(preset.name.trim().length > 0, preset.id);
      assert.ok(preset.description.length > 40, preset.id);
      assert.ok(pricePresetInOpenRange(preset), `${preset.id} outside open travel`);
      assert.ok(preset.spot >= PRICE_OPEN.spot.min && preset.spot <= PRICE_OPEN.spot.max);
      assert.ok(preset.atmPct >= PRICE_OPEN.vol.min && preset.atmPct <= PRICE_OPEN.vol.max);
      assert.ok(preset.days >= PRICE_OPEN.days.min && preset.days <= PRICE_OPEN.days.max);
      assert.ok(preset.ratePct >= PRICE_OPEN.rate.min && preset.ratePct <= PRICE_OPEN.rate.max);
      assert.ok(preset.divPct >= PRICE_OPEN.div.min && preset.divPct <= PRICE_OPEN.div.max);
      assert.ok(
        preset.probePct >= PROBE_TRAVEL.strike.open.min &&
          preset.probePct <= PROBE_TRAVEL.strike.open.max,
        preset.id,
      );
    }
  });

  it("covers the teaching situations the page needs", () => {
    const ids = PRICE_PRESETS.map((p) => p.id);
    for (const id of [
      "calm-blue-chip",
      "earnings-week",
      "deep-itm-call",
      "otm-lottery",
      "leap-180",
      "high-rate-2023",
      "high-dividend",
      "parity-view",
    ]) {
      assert.ok(ids.includes(id), id);
    }
    const byId = Object.fromEntries(PRICE_PRESETS.map((p) => [p.id, p]));
    assert.ok(byId["calm-blue-chip"].atmPct < 20);
    assert.ok(byId["earnings-week"].days <= 14);
    assert.ok(byId["earnings-week"].atmPct >= 40);
    assert.ok(byId["deep-itm-call"].probePct < 100);
    assert.ok(byId["otm-lottery"].probePct > 100);
    assert.ok(byId["leap-180"].days >= 150);
    assert.ok(byId["high-rate-2023"].ratePct >= 5);
    assert.ok(byId["high-dividend"].divPct > byId["high-dividend"].ratePct);
    assert.match(byId["parity-view"].description, /C − P|parity/i);
  });
});
