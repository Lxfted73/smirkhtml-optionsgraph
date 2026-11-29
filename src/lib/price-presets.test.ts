import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { forwardPrice } from "./black76.ts";
import { PRICE_OPEN, GREEKS_TRAVEL } from "./case-ranges.ts";
import {
  ORIGINAL_PRICE_PRESET_IDS,
  PRICE_PRESETS,
  PRICE_PRESET_GROUPS,
  pricePresetInOpenRange,
  pricePresetsByGroup,
} from "./price-presets.ts";

describe("Price teaching presets", () => {
  it("has about twenty to thirty named setups, each inside open ranges, with a short description", () => {
    assert.ok(
      PRICE_PRESETS.length >= 20 && PRICE_PRESETS.length <= 30,
      `got ${PRICE_PRESETS.length}`,
    );
    const ids = new Set<string>();
    for (const preset of PRICE_PRESETS) {
      assert.ok(!ids.has(preset.id), `duplicate id ${preset.id}`);
      ids.add(preset.id);
      assert.ok(preset.name.trim().length > 0, preset.id);
      assert.ok(PRICE_PRESET_GROUPS.includes(preset.group), `${preset.id} group ${preset.group}`);
      assert.ok(preset.description.length > 40, preset.id);
      const original = (ORIGINAL_PRICE_PRESET_IDS as readonly string[]).includes(preset.id);
      if (!original) {
        assert.ok(
          /illustrative|approximate|teaching only/i.test(preset.description),
          `${preset.id} should be labelled illustrative`,
        );
      }
      assert.ok(pricePresetInOpenRange(preset), `${preset.id} outside open travel`);
      assert.ok(preset.spot >= PRICE_OPEN.spot.min && preset.spot <= PRICE_OPEN.spot.max);
      assert.ok(preset.atmPct >= PRICE_OPEN.vol.min && preset.atmPct <= PRICE_OPEN.vol.max);
      assert.ok(preset.days >= PRICE_OPEN.days.min && preset.days <= PRICE_OPEN.days.max);
      assert.ok(preset.ratePct >= PRICE_OPEN.rate.min && preset.ratePct <= PRICE_OPEN.rate.max);
      assert.ok(preset.divPct >= PRICE_OPEN.div.min && preset.divPct <= PRICE_OPEN.div.max);
      assert.ok(
        preset.probePct >= GREEKS_TRAVEL.strike.open.min &&
          preset.probePct <= GREEKS_TRAVEL.strike.open.max,
        preset.id,
      );
    }
  });

  it("keeps the original eight presets and their levers", () => {
    const byId = Object.fromEntries(PRICE_PRESETS.map((p) => [p.id, p]));
    for (const id of ORIGINAL_PRICE_PRESET_IDS) {
      assert.ok(byId[id], id);
    }
    const same = (
      id: string,
      levers: {
        spot: number;
        days: number;
        ratePct: number;
        divPct: number;
        atmPct: number;
        probePct: number;
      },
    ) => {
      const p = byId[id];
      assert.equal(p.spot, levers.spot, id);
      assert.equal(p.days, levers.days, id);
      assert.equal(p.ratePct, levers.ratePct, id);
      assert.equal(p.divPct, levers.divPct, id);
      assert.equal(p.atmPct, levers.atmPct, id);
      assert.equal(p.probePct, levers.probePct, id);
    };
    same("calm-blue-chip", {
      spot: 100,
      days: 30,
      ratePct: 4,
      divPct: 2,
      atmPct: 12,
      probePct: 100,
    });
    same("earnings-week", {
      spot: 100,
      days: 7,
      ratePct: 4,
      divPct: 1.5,
      atmPct: 50,
      probePct: 100,
    });
    same("deep-itm-call", {
      spot: 100,
      days: 30,
      ratePct: 4,
      divPct: 1.5,
      atmPct: 22,
      probePct: 80,
    });
    same("otm-lottery", {
      spot: 100,
      days: 21,
      ratePct: 4,
      divPct: 1.5,
      atmPct: 35,
      probePct: 125,
    });
    same("leap-180", { spot: 100, days: 180, ratePct: 4, divPct: 1.5, atmPct: 22, probePct: 100 });
    same("high-rate-2023", {
      spot: 100,
      days: 90,
      ratePct: 5.25,
      divPct: 1.5,
      atmPct: 22,
      probePct: 100,
    });
    same("high-dividend", {
      spot: 100,
      days: 90,
      ratePct: 4,
      divPct: 6,
      atmPct: 20,
      probePct: 100,
    });
    same("parity-view", { spot: 100, days: 30, ratePct: 4, divPct: 1.5, atmPct: 22, probePct: 90 });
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

  it("covers the synthesized situations the page should teach", () => {
    const byId = Object.fromEntries(PRICE_PRESETS.map((p) => [p.id, p]));
    assert.ok(byId["index-atm"], "index");
    assert.ok(byId["index-atm"].spot !== 100);
    assert.ok(byId["pre-earnings"].days > byId["earnings-week"].days);
    assert.ok(byId["pre-earnings"].days <= 21);
    assert.ok(byId["low-vol-utility"].atmPct <= 12);
    assert.ok(byId["low-vol-utility"].divPct > byId["low-vol-utility"].ratePct);
    assert.ok(byId["meme-high-iv"].atmPct >= 60);
    assert.ok(byId["meme-high-iv"].divPct === 0);
    assert.ok(byId["zero-rate-era"].ratePct < 1);
    assert.ok(byId["week-to-expiry"].days <= 7);
    assert.ok(byId["year-leap"].days >= 360);
    assert.ok(byId["deep-itm-put"].probePct > 100);
    assert.ok(byId["close-otm-put"].probePct < 100);
    for (const id of ["gold-futures", "crude-futures"] as const) {
      const p = byId[id];
      assert.equal(p.ratePct, p.divPct, `${id} should set q = r so F = S`);
      const forward = forwardPrice(p.spot, p.ratePct / 100, p.divPct / 100, p.days / 365);
      assert.ok(Math.abs(forward - p.spot) < 1e-12, `${id} F=${forward} S=${p.spot}`);
    }
    assert.ok(byId["crude-futures"].atmPct > byId["gold-futures"].atmPct);
  });

  it("groups every preset once, with no empty groups", () => {
    const grouped = pricePresetsByGroup();
    assert.deepEqual(
      grouped.map((entry) => entry.group),
      [...PRICE_PRESET_GROUPS],
    );
    const ids = grouped.flatMap((entry) => entry.presets.map((p) => p.id));
    assert.equal(ids.length, PRICE_PRESETS.length);
    assert.equal(new Set(ids).size, PRICE_PRESETS.length);
  });
});
