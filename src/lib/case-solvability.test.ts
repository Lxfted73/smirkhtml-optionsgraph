import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { forwardLiveCase, forwardLiveStart } from "./case-live.ts";
import { snapToGrid } from "./case-ranges.ts";
import { forwardInputs } from "./cases.ts";
import { forwardPrice } from "./black76.ts";
import {
  QUIZ_LEVELS,
  QUIZ_PAGES,
  caseIdRange,
  caseUnwinnable,
  firstUnwinnable,
} from "./case-solvability.ts";

describe("snapToGrid", () => {
  it("clamps, then lands on the step, without leaving the range", () => {
    assert.equal(snapToGrid(4.8, { min: 0, max: 2 }, 0.1), 2);
    assert.equal(snapToGrid(-1, { min: 0, max: 2 }, 0.1), 0);
    assert.equal(snapToGrid(22.37, { min: 15, max: 40 }, 0.5), 22.5);
    assert.equal(snapToGrid(15, { min: 15, max: 40 }, 0.5), 15);
    assert.equal(snapToGrid(40, { min: 15, max: 40 }, 0.5), 40);
  });
});

describe("live case solvability", () => {
  it("makes Forward 33186 winnable without changing the raw draw", () => {
    const raw = forwardInputs(33186);
    assert.equal(raw.ratePct, 4.8);
    assert.equal(raw.divPct, 0.4);
    assert.equal(raw.days, 73);
    const live = forwardLiveCase(33186);
    assert.deepEqual(live.constraint.kinds, ["futures"]);
    assert.equal(live.target, 100);
    assert.equal(live.locks.ratePct, 2);
    assert.ok(live.freeDiv);
    const F = (q: number) =>
      forwardPrice(
        live.locks.spot,
        (live.locks.ratePct ?? 0) / 100,
        q / 100,
        (live.locks.days ?? 0) / 365,
      );
    assert.equal(F(2), 100);
    assert.ok(F(2) >= live.low && F(2) <= live.high);
    const start = forwardLiveStart(33186);
    const startF = forwardPrice(
      start.spot,
      start.ratePct / 100,
      start.divPct / 100,
      start.days / 365,
    );
    assert.ok(startF < live.low || startF > live.high, `start F ${startF} inside the band`);
    assert.equal(caseUnwinnable("forward", 33186, "slider"), null);
    assert.equal(caseUnwinnable("forward", 33186, "type"), null);
    assert.deepEqual(forwardInputs(33186), raw);
  });

  it("has a reachable slider state and a Type answer on every live case 10000–59999", () => {
    const failures: string[] = [];
    for (const page of QUIZ_PAGES) {
      for (const level of QUIZ_LEVELS) {
        const { lo, hi } = caseIdRange(level);
        const slider = firstUnwinnable(page, lo, hi, "slider");
        if (slider) failures.push(`${page} slider ${slider}`);
        const typed = firstUnwinnable(page, lo, hi, "type");
        if (typed) failures.push(`${page} type ${typed}`);
      }
    }
    assert.equal(failures.join("\n"), "");
  });
});
