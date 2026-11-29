import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CASE_LEVELS } from "./case-number.ts";
import { hasKind } from "./case-constraints.ts";
import { forwardLiveCase } from "./case-live.ts";
import {
  SOLVABLE_PAGES,
  forwardPageRange,
  forwardSolveSpec,
  gridOf,
  solveCase,
  unsolvableCases,
  type SolveSpec,
} from "./case-solvable.ts";

/**
 * Sampled on purpose to keep `npm test` quick (about 9 s): every 4th seed in each level
 * (2,500 per level, 12,500 per page), plus seed 8 so 30008 (an L3 futures case whose raw rate sits off the dividend travel) is always in. The exhaustive
 * 10000–59999 sweep lives in case-solvability.test.ts; this is an independent cross-check
 * that walks each page's actual slider stops.
 */
const SEEDS = [...Array.from({ length: 2500 }, (_, i) => i * 4), 8];

describe("case solvability sweep (page slider stops)", () => {
  it("lands every sampled live case on Forward, Price, Delta, IV, and Smile, L1–L5", () => {
    for (const page of SOLVABLE_PAGES) {
      const bad = unsolvableCases([page], SEEDS, CASE_LEVELS);
      assert.equal(
        bad.length,
        0,
        `${page}: ${bad.length} unwinnable, first ${bad
          .slice(0, 10)
          .map((b) => `${b.caseId} (${b.row})`)
          .join(", ")}`,
      );
    }
  });

  it("Forward 30008 (futures) has its q = r answer on the dividend slider", () => {
    const live = forwardLiveCase(30008);
    assert.ok(hasKind(live.constraint, "futures"));
    const div = forwardPageRange(30008, "div")!;
    const rate = live.locks.ratePct!;
    assert.ok(rate >= div.min && rate <= div.max, `rate ${rate} off dividend travel ${JSON.stringify(div)}`);
    assert.equal(forwardPageRange(30008, "rate"), null);
    assert.equal(forwardPageRange(30008, "days"), null);
    const hit = solveCase(forwardSolveSpec(30008));
    assert.ok(hit, "no dividend stop lands F in the band");
  });

  it("reports a case whose band no slider stop can reach", () => {
    const spec: SolveSpec = {
      page: "forward",
      caseId: 0,
      level: 3,
      free: [{ key: "div", range: { min: 0, max: 2 }, step: 0.1 }],
      start: { div: 0 },
      rows: [{ label: "x", low: 4.75, high: 4.85 }],
      read: (s) => [s.div!],
      witness: { div: 4.8 },
    };
    assert.equal(solveCase(spec), null);
    assert.deepEqual(solveCase({ ...spec, free: [{ key: "div", range: { min: 0, max: 6 }, step: 0.1 }] }), { div: 4.8 });
  });

  it("gridOf lists slider stops from min to max", () => {
    assert.deepEqual(gridOf({ min: 0, max: 0.3 }, 0.1), [0, 0.1, 0.2, 0.3]);
    assert.deepEqual(gridOf({ min: 7, max: 9 }, 1), [7, 8, 9]);
  });
});
