import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PRICE_PRESETS } from "./price-presets.ts";
import { PRICE_SCENARIOS } from "./price-case-scenarios.ts";
import {
  CASE_LINE_NOTES,
  CASE_LINE_NOUNS,
  GENERIC_PRICE_NOUNS,
  PRESET_NOTES,
  PRESET_NOUNS,
  caseLineNote,
  caseLineNouns,
  presetNote,
  presetNouns,
} from "./scenario-nouns.ts";

describe("scenario nouns and notes", () => {
  it("falls back to generic labels that still carry the symbols", () => {
    assert.equal(presetNouns(null).underlying, null);
    assert.equal(GENERIC_PRICE_NOUNS.labels.spot, "Spot (S)");
    assert.equal(GENERIC_PRICE_NOUNS.labels.div, "Dividend yield (q)");
    assert.equal(GENERIC_PRICE_NOUNS.labels.vol, "ATM vol (σ)");
    assert.equal(GENERIC_PRICE_NOUNS.labels.days, "Days to expiry (T)");
    assert.equal(GENERIC_PRICE_NOUNS.labels.rate, "Rate (r)");
    assert.equal(GENERIC_PRICE_NOUNS.labels.strike, "Strike, percent of forward (K/F)");
  });

  it("gives every Price teaching preset a noun pack and a things-to-note line", () => {
    for (const preset of PRICE_PRESETS) {
      assert.ok(PRESET_NOUNS[preset.id], preset.id);
      const nouns = presetNouns(preset.id);
      assert.ok(nouns.labels.spot.includes("(S)"), preset.id);
      const note = presetNote(preset.id);
      assert.ok(note && note.length > 20, preset.id);
      assert.ok(!/\$\d+\.\d{2}/.test(note!), preset.id);
    }
    assert.equal(presetNote("nope"), null);
  });

  it("uses scenario-specific names for futures, utilities, and earnings", () => {
    assert.match(presetNouns("crude-futures").labels.spot, /Crude futures price \(S\)/);
    assert.match(presetNouns("low-vol-utility").labels.div, /Utility dividend yield \(q\)/);
    assert.match(presetNouns("earnings-week").labels.days, /Days until earnings \(T\)/);
    assert.equal(Object.keys(PRESET_NOTES).length, PRICE_PRESETS.length);
  });

  it("gives every seeded Price case line nouns and a note, without leaking a dollar target", () => {
    for (const s of PRICE_SCENARIOS) {
      assert.ok(CASE_LINE_NOUNS[s.line], s.line);
      assert.ok(CASE_LINE_NOTES[s.line], s.line);
      const nouns = caseLineNouns(s.line);
      assert.ok(nouns.underlying || nouns === caseLineNouns("nope"));
      assert.ok(nouns.labels.spot.includes("(S)"));
      assert.ok(!/\$\d+\.\d{2}/.test(caseLineNote(s.line)!), s.line);
    }
  });
});
