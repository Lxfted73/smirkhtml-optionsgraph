import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { priceInputs } from "./cases.ts";
import { tonesOf } from "./price-case-scenarios.ts";
import {
  CONSTRAINT_OFFSET,
  CONSTRAINT_POOL,
  FIXED_DELTA_PAGES,
  allowedConstraints,
  caseConstraint,
  priceCaseConstraint,
  type ConstraintKind,
  type ConstraintPage,
} from "./case-constraints.ts";

const PAGES: ConstraintPage[] = ["forward", "price", "delta", "iv", "smile"];
const LEVELS = [1, 2, 3, 4, 5] as const;

describe("case constraints", () => {
  it("never puts fixed-delta on Forward or Price, and only uses it from Delta onward", () => {
    assert.deepEqual(FIXED_DELTA_PAGES, ["delta", "iv", "smile"]);
    for (const page of ["forward", "price"] as const) {
      for (const level of LEVELS) {
        for (const kinds of CONSTRAINT_POOL[page][level]) {
          assert.ok(!kinds.includes("fixed-delta"), `${page} L${level}: ${kinds.join("+")}`);
        }
      }
    }
    for (const page of FIXED_DELTA_PAGES) {
      const used = CONSTRAINT_POOL[page][1].some((k) => k.includes("fixed-delta")) ||
        CONSTRAINT_POOL[page][3].some((k) => k.includes("fixed-delta"));
      assert.ok(used, `${page} should offer fixed-delta at some level`);
    }
  });

  it("scales difficulty: L1–L2 stay simple, L3 adds mid constraints, L4–L5 add parity and combos", () => {
    const simple: ConstraintKind[] = ["atm-call", "futures", "earnings", "fixed-delta", "open"];
    const mid: ConstraintKind[] = ["premium-budget", "rate-shock", "breakeven"];
    for (const page of PAGES) {
      for (const level of [1, 2] as const) {
        for (const kinds of CONSTRAINT_POOL[page][level]) {
          // Level progression: Forward L2 frees the rate and layers a rate shock that holds days (L1's lever).
          if (page === "forward" && level === 2 && kinds.join() === "rate-shock") continue;
          assert.equal(kinds.length, 1, `${page} L${level} should be a single constraint`);
          assert.ok(
            simple.includes(kinds[0]!),
            `${page} L${level} has ${kinds[0]} (expected a simple kind)`,
          );
          assert.ok(!mid.includes(kinds[0]!), `${page} L${level} should not have ${kinds[0]}`);
          assert.ok(kinds[0] !== "parity", `${page} L${level} should not have parity`);
        }
      }
      const l3kinds = new Set(CONSTRAINT_POOL[page][3].flat());
      if (page === "price") {
        for (const kind of mid) assert.ok(l3kinds.has(kind), `Price L3 missing ${kind}`);
        assert.ok(!l3kinds.has("parity"), "Price L3 should not have parity yet");
      }
      if (page === "forward") {
        assert.ok(l3kinds.has("rate-shock") && l3kinds.has("futures"));
        assert.ok(!l3kinds.has("premium-budget") && !l3kinds.has("parity"));
      }
      const late = [...CONSTRAINT_POOL[page][4], ...CONSTRAINT_POOL[page][5]];
      if (page === "price") {
        assert.ok(late.some((k) => k.includes("parity")), "Price L4/L5 should add parity");
        assert.ok(late.some((k) => k.length > 1), "Price L4/L5 should add combined constraints");
      }
    }
  });

  it("is deterministic and keeps offset 302 off the target, start, and scenario offsets", () => {
    assert.equal(CONSTRAINT_OFFSET, 302);
    for (const off of [1, 2, 3, 4, 5, 101, 102, 103, 104, 105, 202]) {
      assert.notEqual(CONSTRAINT_OFFSET, off);
    }
    for (const page of PAGES) {
      const a = caseConstraint(page, 30421);
      const b = caseConstraint(page, 30421);
      assert.deepEqual(a, b);
    }
    const raw = priceInputs(10842);
    assert.deepEqual(priceCaseConstraint(10842, raw), priceCaseConstraint(10842, raw));
  });

  it("always has at least one allowed bundle per page and level", () => {
    for (const page of PAGES) {
      for (const level of LEVELS) {
        const tones = page === "price" ? tonesOf(priceInputs(level * 10000 + 42)) : undefined;
        const pool = allowedConstraints(page, level, tones);
        assert.ok(pool.length >= 1, `${page} L${level}`);
      }
    }
  });

  it("does not print a numeric target in the constraint line", () => {
    for (const page of PAGES) {
      for (const level of LEVELS) {
        for (let n = 0; n < 40; n++) {
          const id = level * 10000 + n * 17;
          const { line } = caseConstraint(page, id);
          assert.ok(!/\$\d+\.\d{2}/.test(line), `${page} ${id}: ${line}`);
        }
      }
    }
  });
});
