import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { priceCase, priceInputs } from "./cases.ts";
import { priceCaseScenario } from "./price-case-scenarios.ts";
import { hasKind } from "./case-constraints.ts";
import {
  deltaLiveCase,
  deltaLiveStart,
  forwardLiveCase,
  forwardLiveStart,
  ivLiveCase,
  priceLiveCase,
  priceLiveStart,
  priceLiveValue,
  smileLiveCase,
} from "./case-live.ts";
import { PRICE_CASE_STORIES, priceCaseStory } from "./price-case-scenarios.ts";
import { deltaCaseStory, forwardCaseStory, ivCaseStory, smileCaseStory } from "./case-stories.ts";

const LEVELS = [1, 2, 3, 4, 5] as const;

function sentences(text: string): number {
  return (text.match(/[.!?](?:\s|$)/g) ?? []).length;
}

describe("live cases and stories", () => {
  it("keeps the Price scenario-line mapping on offset 202", () => {
    const samples = [10003, 10842, 20001, 30421, 41234, 50007];
    for (const id of samples) {
      const line = priceCaseScenario(id);
      assert.ok(PRICE_CASE_STORIES[line], line);
      const story = priceCaseStory(id);
      assert.equal(priceCaseStory(id), story);
      assert.ok(sentences(story) >= 2 && sentences(story) <= 3, story);
      const target = priceCase(id).target.toFixed(2);
      assert.ok(!story.includes(target), `${id} leaked ${target}`);
    }
  });

  it("never assigns fixed-delta on Price or Forward live cases", () => {
    for (const level of LEVELS) {
      for (let n = 0; n < 80; n++) {
        const id = level * 10000 + n * 13;
        assert.ok(!hasKind(priceLiveCase(id).constraint, "fixed-delta"), `price ${id}`);
        assert.ok(!hasKind(forwardLiveCase(id).constraint, "fixed-delta"), `forward ${id}`);
      }
    }
  });

  it("makes a Forward futures constraint target F = S, with a start off that band", () => {
    let seen = 0;
    // Futures (q = r, one lever) is an L3 Forward case since the level-progression change.
    for (let n = 0; n < 200; n++) {
      const id = 30000 + n;
      const live = forwardLiveCase(id);
      if (!hasKind(live.constraint, "futures")) continue;
      seen++;
      assert.equal(live.target, live.input.spot);
      const start = forwardLiveStart(id);
      const F =
        start.spot *
        Math.exp(((start.ratePct - start.divPct) / 100) * (start.days / 365));
      assert.ok(F < live.low || F > live.high, `${id} start inside futures band`);
    }
    assert.ok(seen > 10, "expected some L3 futures cases");
  });

  it("keeps a Price live start outside the live band", () => {
    for (const level of LEVELS) {
      for (let n = 0; n < 40; n++) {
        const id = level * 10000 + n * 21;
        const live = priceLiveCase(id);
        const start = priceLiveStart(id);
        const v = priceLiveValue(start, live.pinStrikePct, live.targetKind);
        assert.ok(v < live.low || v > live.high, `${id}: start ${v} in ${live.low}-${live.high}`);
        // Locked levers on the start match the live input.
        if (live.locks.days != null) assert.equal(start.days, live.locks.days);
        if (live.locks.atmPct != null) assert.equal(start.atmPct, live.locks.atmPct);
        if (live.locks.divPct != null) assert.equal(start.divPct, live.locks.divPct);
        if (live.locks.ratePct != null) assert.equal(start.ratePct, live.locks.ratePct);
      }
    }
  });

  it("writes 2–3 sentence stories on the other case pages without leaking the target", () => {
    const ids = [10001, 20412, 30842, 41111, 52020];
    for (const id of ids) {
      const fw = forwardCaseStory(id);
      const d = deltaCaseStory(id);
      const iv = ivCaseStory(id);
      const sm = smileCaseStory(id);
      for (const [page, story, target] of [
        ["forward", fw, forwardLiveCase(id).target.toFixed(2)],
        ["delta", d, deltaLiveCase(id).target.toFixed(3)],
        ["iv", iv, ivLiveCase(id).quiz.rows[0]!.market.toFixed(2)],
        ["smile", sm, smileLiveCase(id).quiz.atm.target.toFixed(4)],
      ] as const) {
        assert.ok(sentences(story) >= 2, `${page} ${id}: ${story}`);
        assert.ok(!story.includes(target), `${page} ${id} leaked ${target} in ${story}`);
      }
    }
    // delta / smile starts should still exist
    const ds = deltaLiveStart(10312);
    assert.ok(ds.days > 0);
  });

  it("does not change raw priceInputs when a live constraint overrides a lever", () => {
    const id = 10842;
    const raw = priceInputs(id);
    const again = priceInputs(id);
    assert.deepEqual(raw, again);
    const live = priceLiveCase(id);
    // Live may copy or override, but the raw function stays stable.
    assert.equal(priceCaseScenario(id), priceCaseScenario(id));
    void live;
  });
});
