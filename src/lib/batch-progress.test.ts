import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  FORWARD_MULTI_LEVER_LEVELS,
  forwardFreeLevers,
  forwardLiveCase,
  forwardLiveStart,
  forwardSingleLeverWins,
  priceLiveCase,
} from "./case-live.ts";
import { caseConstraint } from "./case-constraints.ts";
import { FORWARD_TOLERANCE } from "./case-ranges.ts";
import { TALE_ORDER, taleText, timeWords } from "./price-stories.ts";
import { PRICE_LEVEL_HELD, priceTaskLine } from "./price-story-view.ts";
import { GENERIC_PRICE_NOUNS } from "./scenario-nouns.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const LEVELS = [1, 2, 3, 4, 5] as const;
const band = { low: "1.00", high: "1.20" };

test("B3: story time words follow the live case's days", () => {
  assert.match(timeWords(7).due, /week/);
  assert.match(timeWords(30).due, /weeks/);
  assert.match(timeWords(90).due, /months/);
  for (const tale of TALE_ORDER) {
    for (const full of [false, true]) {
      const short = taleText(tale, full, band, 7);
      assert.doesNotMatch(short, /months/, `${tale} at 7 days`);
      assert.doesNotMatch(taleText(tale, full, band, 200), /\bweek\b/, `${tale} at 200 days`);
      assert.doesNotMatch(short, /\{(coming|next|due)\}/, `${tale} slots filled`);
    }
  }
});

test("B4: the Price task line lists the live case's extra holds", () => {
  const line = priceTaskLine(2, GENERIC_PRICE_NOUNS, ["vol"]);
  assert.match(line, /stay held\./);
  assert.match(line.split(/ moves?\./)[1] ?? "", /vol/i);
  for (const level of LEVELS) {
    for (let n = 0; n < 200; n++) {
      const live = priceLiveCase(level * 10000 + n);
      const t = priceTaskLine(level, GENERIC_PRICE_NOUNS, live.extraHoldKeys);
      const heldPart = t.split(/ moves?\./)[1] ?? "";
      for (const key of live.extraHoldKeys) {
        if (key === "strike") continue;
        const word =
          key === "vol" ? /vol/i : key === "days" ? /days/i : key === "rate" ? /rate/i : /yield/i;
        assert.match(heldPart, word, `case ${level * 10000 + n} holds ${key}: ${t}`);
      }
    }
  }
});

test("B5: Forward L4 and L5 bands widened a bit and every case needs two or more levers", () => {
  assert.equal(FORWARD_TOLERANCE[4], 0.03);
  assert.equal(FORWARD_TOLERANCE[5], 0.015);
  assert.deepEqual([...FORWARD_MULTI_LEVER_LEVELS], [4, 5]);
  for (const level of [4, 5]) {
    for (let n = 0; n < 150; n++) {
      const id = level * 10000 + n;
      const live = forwardLiveCase(id);
      assert.ok(forwardFreeLevers(live).length >= 2, `case ${id} frees 2+ levers`);
      assert.deepEqual(
        forwardSingleLeverWins(id, forwardLiveStart(id), live),
        [],
        `case ${id} no one-lever win`,
      );
    }
  }
});

test("B6: Forward progression frees more levers by level and layers story locks on freed levers", () => {
  const maxFree: number[] = [];
  const locked: number[] = [];
  for (const level of LEVELS) {
    let most = 0;
    let lockedCount = 0;
    for (let n = 0; n < 200; n++) {
      const live = forwardLiveCase(level * 10000 + n);
      most = Math.max(most, forwardFreeLevers(live).length);
      if (!live.constraint.kinds.includes("open")) lockedCount += 1;
    }
    maxFree.push(most);
    locked.push(lockedCount);
  }
  assert.deepEqual(maxFree, [1, 2, 3, 3, 3]);
  assert.equal(locked[0], 0, "L1 stays plain");
  assert.ok(locked[1]! > 0 && locked[2]! > 0, "L2 and L3 lock a freed lever in some cases");
  assert.equal(caseConstraint("forward", 40001).kinds[0], "open");
});

test("B6: Price progression frees a lever each level and layers holds on already-free levers", () => {
  for (let l = 1; l < 5; l++) {
    assert.ok(
      PRICE_LEVEL_HELD[(l + 1) as 2]!.length < PRICE_LEVEL_HELD[l as 1]!.length,
      `L${l + 1} frees one more`,
    );
  }
  for (const level of [2, 3, 4, 5] as const) {
    let layered = 0;
    for (let n = 0; n < 300; n++) {
      const holds = priceLiveCase(level * 10000 + n).extraHoldKeys;
      if (holds.some((k) => k !== "strike" && !PRICE_LEVEL_HELD[level].includes(k as never)))
        layered += 1;
    }
    assert.ok(layered > 0, `L${level} layers a hold on a freed lever`);
  }
});

test("B7: Price story picker and story text render before the case card", () => {
  const price = src("../routes/price.tsx");
  const story = price.indexOf('data-testid="price-story"');
  const card = price.indexOf("<CaseMark");
  assert.ok(story > 0 && card > 0 && story < card);
  assert.match(price, /appearance-none/);
  assert.match(src("../components/desk-ui.tsx"), /data-testid="case-task"/);
});

test("B8: Greeks structure matches the other pages (reader vs levers, held line, refreshers, compact presets)", () => {
  const probe = src("../routes/greeks.tsx");
  assert.match(probe, /data-testid="greeks-held"/);
  assert.match(probe, /Reader · moves the gold line, not the curve/);
  assert.match(probe, /Read at strike \(doesn't change the curve\)/);
  assert.match(probe, /data-testid="greeks-levers"/);
  const terms = [
    "Tenor (from Forward)",
    "Vol σ (from Price)",
    "Delta (from Delta)",
    "Smile (from Smile)",
  ];
  const at = terms.map((t) => probe.indexOf(t));
  assert.ok(
    at.every((i) => i > 0),
    "refresher terms present",
  );
  assert.deepEqual(
    [...at].sort((a, b) => a - b),
    at,
    "refreshers in nav order",
  );
  assert.match(probe, /dense/);
  assert.match(probe, /<CaseMark/, "Greeks has scored cases (was caseless as Probe)");
  assert.match(
    src("../components/desk-ui.tsx"),
    /min-h-9 [^"]*px-2\.5 text-xs md:min-h-11 md:text-sm/,
  );
});
