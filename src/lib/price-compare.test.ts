import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { forwardPrice, quoteAt, smileVol } from "./black76.ts";
import {
  MAX_PRICE_GHOSTS,
  chartGhostLabel,
  formatGhostLabel,
  paramsEqual,
  pinPriceCurve,
  priceCurvePoints,
  spaceGhostLabels,
  type PriceCurveParams,
} from "./price-compare.ts";

const base: PriceCurveParams = {
  spot: 100,
  days: 30,
  ratePct: 4,
  divPct: 1.5,
  atmPct: 22,
  slope: -0.45,
  convexity: 0.35,
};

describe("price compare ghosts", () => {
  it("labels a pin by what differs from the live curve, and falls back to a short summary", () => {
    assert.equal(formatGhostLabel({ ...base, days: 30 }, { ...base, days: 180 }), "30d");
    assert.equal(formatGhostLabel({ ...base, days: 180 }, { ...base, days: 30 }), "180d");
    assert.equal(formatGhostLabel({ ...base, ratePct: 0 }, { ...base, ratePct: 5 }), "r=0%");
    assert.equal(formatGhostLabel({ ...base, ratePct: 5 }, { ...base, ratePct: 0 }), "r=5%");
    assert.equal(
      formatGhostLabel({ ...base, days: 30, ratePct: 0 }, { ...base, days: 180, ratePct: 5 }),
      "30d · r=0%",
    );
    assert.equal(formatGhostLabel(base, base), "30d · r=4%");
    assert.equal(
      formatGhostLabel({ ...base, days: 180, ratePct: 5, atmPct: 40, divPct: 0 }, base),
      "180d · r=5%",
    );
  });

  it("draws the same 70–130% of F grid the Price chart uses, from Black-76", () => {
    const points = priceCurvePoints(base);
    assert.equal(points.length, 61);
    const time = base.days / 365;
    const rate = base.ratePct / 100;
    const dividend = base.divPct / 100;
    const forward = forwardPrice(base.spot, rate, dividend, time);
    assert.equal(points[0]!.strike, Number((0.7 * forward).toFixed(2)));
    assert.equal(points[60]!.strike, Number((1.3 * forward).toFixed(2)));
    const mid = points[30]!;
    const strike = 1 * forward;
    assert.equal(mid.strike, Number(strike.toFixed(2)));
    const vol = smileVol(Math.log(1), base.atmPct / 100, base.slope, base.convexity);
    const quote = quoteAt(forward, strike, time, rate, dividend, vol);
    assert.equal(mid.call, Number(quote.call.toFixed(3)));
    assert.equal(mid.put, Number(quote.put.toFixed(3)));
  });

  it("pins at most three unique curves and keeps earlier pins when full", () => {
    let ghosts = pinPriceCurve([], base, 1);
    ghosts = pinPriceCurve(ghosts, base, 2);
    assert.equal(ghosts.length, 1);
    ghosts = pinPriceCurve(ghosts, { ...base, days: 90 }, 3);
    ghosts = pinPriceCurve(ghosts, { ...base, days: 180 }, 4);
    assert.equal(ghosts.length, 3);
    const full = pinPriceCurve(ghosts, { ...base, days: 7 }, 5);
    assert.equal(full.length, MAX_PRICE_GHOSTS);
    assert.equal(full.at(-1)?.params.days, 180);
    assert.ok(paramsEqual(full[0]!.params, base));
  });

  it("hides a later end-label when two ghosts finish too close in price", () => {
    const spaced = spaceGhostLabels(
      [
        { id: 1, label: "30d", y: 2.5 },
        { id: 2, label: "r=4%", y: 2.6 },
        { id: 3, label: "180d", y: 5 },
      ],
      0.5,
    );
    assert.equal(spaced[0]!.showLabel, true);
    assert.equal(spaced[1]!.showLabel, false);
    assert.equal(spaced[2]!.showLabel, true);
  });

  it("shortens a multi-token label at the chart end, and leaves a short one alone", () => {
    assert.equal(chartGhostLabel("30d · r=4%"), "30d");
    assert.equal(chartGhostLabel("r=4%"), "r=4%");
    assert.equal(chartGhostLabel("180d · r=0%"), "180d");
  });
});
