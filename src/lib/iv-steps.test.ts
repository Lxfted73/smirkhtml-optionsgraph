import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ivCase, ivInputs, ivMarketVol } from "./cases.ts";
import { forwardPrice } from "./black76.ts";
import { IV_HELD } from "./case-ranges.ts";
import {
  ivAtmShortcutVol,
  ivSolveSteps,
  ivSolveStepsText,
  ivStepGivens,
} from "./iv-steps.ts";

function inputsFor(caseId: number) {
  const quiz = ivCase(caseId);
  const row = quiz.rows[0];
  const time = quiz.days / 365;
  const forward = forwardPrice(IV_HELD.spot, IV_HELD.ratePct / 100, IV_HELD.divPct / 100, time);
  return {
    forward,
    strike: row.strike,
    days: quiz.days,
    ratePct: IV_HELD.ratePct,
    market: row.market,
    trueVol: ivMarketVol(ivInputs(caseId), row.strikePct),
  };
}

function leakedVolStrings(volPct: number): string[] {
  const out = new Set<string>();
  for (const digits of [1, 2, 3]) {
    out.add(volPct.toFixed(digits));
    out.add((volPct / 100).toFixed(digits + 2));
  }
  return [...out].filter((s) => s.replace(".", "").length >= 3);
}

describe("IV Type-mode solve steps", () => {
  it("lists this case's known inputs and the five method steps", () => {
    const x = inputsFor(10000);
    const steps = ivSolveSteps(x);
    const givens = ivStepGivens(x);
    assert.equal(steps.length, 5);
    assert.match(givens, /F = /);
    assert.match(givens, /K = /);
    assert.match(givens, new RegExp(`T = ${x.days}/365`));
    assert.match(givens, /r = 4%/);
    assert.match(givens, /C_mkt = /);
    assert.match(steps[0].body, /σ ≈ C_mkt \/ \(0\.4·F·√T·exp\(−rT\)\)/);
    assert.match(steps[1].body, /d1 = \[ln\(F\/K\) \+ ½σ²T\] \/ \(σ√T\)/);
    assert.match(steps[2].body, /C_model = exp\(−rT\)·\[F·N\(d1\) − K·N\(d2\)\]/);
    assert.match(steps[3].body, /C_model − C_mkt/);
    assert.match(steps[4].body, /σ_new = σ_old − \(C_model − C_mkt\) \/ ν/);
    assert.match(steps[4].body, /bisect/);
  });

  it("does not print the true σ or the evaluated ATM shortcut, on ATM and off-money cases", () => {
    for (const caseId of [10000, 20000, 30000, 40000, 50000]) {
      const x = inputsFor(caseId);
      const text = ivSolveStepsText(x);
      const shortcut = ivAtmShortcutVol(x) * 100;
      for (const leak of [...leakedVolStrings(x.trueVol), ...leakedVolStrings(shortcut)]) {
        assert.equal(text.includes(leak), false, `case ${caseId} leaked ${leak}`);
      }
      // The market price may appear; the solved vol must not appear as a bare percent.
      assert.doesNotMatch(text, new RegExp(`(?<!\\d)${x.trueVol.toFixed(1)}%`));
    }
  });
});
