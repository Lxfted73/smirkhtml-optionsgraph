import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { carryLine, carryLineGeneral, carryReadout, tenorText } from "./forward-carry.ts";
import { forwardHeldByCase, forwardTaskLine, forwardYDomain } from "./forward-view.ts";
import { forwardLiveCase } from "./case-live.ts";
import { FORWARD_CLIENTS, forwardCaseStory, forwardClient } from "./case-stories.ts";
import { hasKind } from "./case-constraints.ts";
import type { ForwardLeverKey, PriceLevelId } from "./case-ranges.ts";

const KEYS: ForwardLeverKey[] = ["spot", "days", "rate", "div"];
const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

describe("forward carry readout", () => {
  it("4%/yr over a 3-month tenor adds about 1%; exact uses continuous compounding", () => {
    const c = carryReadout({ spot: 100, ratePct: 4, divPct: 0, days: 91.25 });
    assert.equal(c.years, 0.25);
    assert.ok(Math.abs(c.approxPct - 1) < 1e-12);
    assert.ok(Math.abs(c.exactPct - (Math.exp(0.01) - 1) * 100) < 1e-12);
    assert.ok(Math.abs(c.forward - 100 * Math.exp(0.01)) < 1e-9);
    assert.equal(c.forward.toFixed(2), "101.01");
  });
  it("dividend yield subtracts; negative carry uses a real minus sign", () => {
    const line = carryLine({ spot: 100, ratePct: 1, divPct: 3, days: 73 });
    assert.match(line, /−2\.0%\/yr × 0\.20 yr ≈ −0\.40%/);
    assert.match(line, /Exact: F = 99\.60/);
  });
  it("tenor text is a length of time only", () => {
    assert.equal(tenorText(67), "67 days = 0.18 yr");
  });
  it("the generalized line never prints a forward and uses symbols for free levers", () => {
    const g = carryLineGeneral({ ratePct: 4, days: 67 });
    assert.match(g, /\(4\.0%\/yr − q\) × 0\.18 yr/);
    assert.doesNotMatch(g, /F =|Exact|≈ [−\d.]+%\./);
    assert.match(carryLineGeneral({}), /\(r − q\) × T/);
  });
});

describe("forward task line from the live case", () => {
  it("futures case 30002 frees the dividend and holds the rest", () => {
    const live = forwardLiveCase(30002);
    const free = KEYS.filter((k) => !forwardHeldByCase(3, live, k));
    assert.deepEqual(free, ["div"]);
    const line = forwardTaskLine(3, free);
    assert.match(line, /^Dividend yield moves\./);
    assert.match(line, /Days, rate and spot are held\./);
    assert.doesNotMatch(line, /Only days/);
  });
  it("every sampled case names each lever exactly once, in the matching half", () => {
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i++) {
        const id = level * 10000 + ((i * 37) % 10000);
        const live = forwardLiveCase(id);
        const free = KEYS.filter((k) => !forwardHeldByCase(level, live, k));
        assert.ok(free.length > 0, `case ${id} has no free lever`);
        const line = forwardTaskLine(level, free);
        const movePart = line.split(".")[0].toLowerCase();
        const heldPart = (line.split(".")[1] ?? "").toLowerCase();
        for (const k of free) {
          const name = k === "div" ? "dividend yield" : k;
          assert.ok(movePart.includes(name), `${id}: ${k} should move in “${line}”`);
        }
        for (const k of KEYS.filter((k) => !free.includes(k))) {
          const name = k === "div" ? "dividend yield" : k;
          assert.ok(heldPart.includes(name), `${id}: ${k} should be held in “${line}”`);
        }
      }
    }
  });
  it("levels 4 and 5 keep the step and plausibility notes", () => {
    assert.match(forwardTaskLine(4, ["rate"]), /2 standard deviations/);
    assert.match(forwardTaskLine(5, ["rate"]), /3 standard deviations/);
  });
});

describe("forward chart zoom", () => {
  it("a narrow band is a strip, not the whole plot", () => {
    const [lo, hi] = forwardYDomain({ min: 100, max: 100.5 }, 100, { low: 99.75, high: 100.25 });
    assert.ok(lo < 99.75 && hi > 100.5);
    assert.ok((100.25 - 99.75) / (hi - lo) < 0.5);
  });
  it("keeps spot and the whole curve in view", () => {
    const [lo, hi] = forwardYDomain({ min: 95, max: 100 }, 100);
    assert.ok(lo < 95 && hi > 100);
  });
});

describe("forward inside cues and wording", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  it("band and ring breathe on a slow cycle (≥ 4 s, far below 3 Hz) and are static under reduced motion", () => {
    for (const cls of ["band-breathe", "inside-ring"]) {
      const m = css.match(new RegExp(`\\.${cls} \\{[^}]*animation: [\\w-]+ (\\d+(?:\\.\\d+)?)s`));
      assert.ok(m, cls);
      assert.ok(Number(m[1]) >= 4, `${cls} cycle ${m[1]}s`);
    }
    const reduced = css.split("@media (prefers-reduced-motion: reduce)").slice(1).join("\n");
    assert.match(reduced, /\.band-breathe,\s*\.inside-ring \{\s*animation: none;/);
  });
  it("stories describe time to expiry in plain words", () => {
    const texts = new Set<string>();
    for (const level of LEVELS) for (let i = 0; i < 200; i++) texts.add(forwardCaseStory(level * 10000 + i * 47));
    const all = [...texts].join(" ");
    assert.doesNotMatch(all, /tenor/i);
    assert.match(all, /time to expiry is/);
  });
});

describe("Forward stories name the client", () => {
  const sweep = Array.from({ length: 2500 }, (_, i) => 10000 + i * 19);
  it("every story says who the learner quotes for and why", () => {
    for (const id of sweep) {
      const story = forwardCaseStory(id);
      const c = forwardClient(id);
      assert.ok(story.startsWith(`You are a dealer quoting a`), `${id}: ${story}`);
      assert.ok(story.includes(` to ${c.client}, who wants to ${c.why}.`), `${id}: ${story}`);
      assert.ok(FORWARD_CLIENTS.includes(c));
    }
  });
  it("futures cases say futures; spot cases say what the yield stands for", () => {
    for (const id of sweep.slice(0, 600)) {
      const live = forwardLiveCase(id);
      const story = forwardCaseStory(id);
      if (hasKind(live.constraint, "futures")) assert.match(story, /futures price on .* q = r/);
      else assert.ok(story.includes(`Here the yield stands for ${forwardClient(id).yieldIs}.`), `${id}`);
    }
  });
  it("names days only when the case holds them", () => {
    for (const id of sweep) {
      const live = forwardLiveCase(id);
      const m = forwardCaseStory(id).match(/quoting a (\d+)-day/);
      if (live.locks.days == null) assert.equal(m, null, `${id} reveals free days`);
      else assert.equal(Number(m?.[1]), live.locks.days, `${id}`);
    }
  });
  it("no single noun dominates, ‘chip’ is gone, and neighbours never share a client", () => {
    const counts = new Map<string, number>();
    for (const id of sweep) counts.set(forwardClient(id).client, (counts.get(forwardClient(id).client) ?? 0) + 1);
    const max = Math.max(...counts.values());
    assert.ok(max / sweep.length < 1.5 / FORWARD_CLIENTS.length, `top client share ${max / sweep.length}`);
    assert.equal(counts.size, FORWARD_CLIENTS.length);
    for (let id = 10000; id < 10400; id++) {
      assert.doesNotMatch(forwardCaseStory(id), /\bchips?\b/i);
      assert.notEqual(forwardClient(id).client, forwardClient(id + 1).client);
    }
    const sectors = new Set(FORWARD_CLIENTS.map((c) => c.sector));
    assert.deepEqual([...sectors].sort(), ["commodity", "energy", "equity", "fx", "metal"]);
  });
});
