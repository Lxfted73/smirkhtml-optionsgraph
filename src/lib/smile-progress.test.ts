import assert from "node:assert/strict";
import test from "node:test";
import {
  smileLesson,
  smileLessonStart,
  smileWingReads,
  SMILE_KNOB_STEP,
  SMILE_LESSON,
} from "./smile-lesson.ts";
import {
  smileCaseStacks,
  smileGoalMarkers,
  smileGoalWhy,
  smileProgress,
  smileStage,
  smileStepEffect,
} from "./smile-progress.ts";

test("L1–L2 read the current curve; L3–L5 read the sentiment in the shape", () => {
  assert.equal(smileStage(1), "read");
  assert.equal(smileStage(2), "read");
  assert.deepEqual(SMILE_LESSON[1].rows, ["atm"]);
  assert.deepEqual(SMILE_LESSON[2].rows, ["putVol"]);
  assert.equal(smileStage(3), "sentiment");
  assert.equal(smileStage(4), "sentiment");
  assert.equal(smileStage(5), "sentiment");
  assert.deepEqual(SMILE_LESSON[3].rows, ["bf"]);
  assert.deepEqual(SMILE_LESSON[4].rows, ["rr", "bf"]);
  assert.deepEqual(SMILE_LESSON[5].rows, ["atm", "rr", "bf"]);
});

test("goal why names the tracked value and its units, with a desk reason and no advice", () => {
  const l1 = smileGoalWhy(1, ["atm"]);
  assert.match(l1, /ATM vol \(in percent\)/);
  assert.match(l1, /level the market is pricing now/);
  assert.doesNotMatch(l1, /\b(buy|sell|should trade|advice)\b/i);
  const l2 = smileGoalWhy(2, ["putVol"]);
  assert.match(l2, /25Δ put vol \(in percent\)/);
  assert.match(l2, /named strike/);
  const l4 = smileGoalWhy(4, ["rr", "bf"]);
  assert.match(l4, /Risk reversal/);
  assert.match(l4, /vol points/);
  assert.match(l4, /Butterfly/);
});

test("distance line: now → target, pts away, closer/farther than the start, or inside", () => {
  const band = { target: 0.22, low: 0.212, high: 0.228 };
  const far = smileProgress("atm", 0.18, band, 0.16);
  assert.match(far.line, /now 18\.00% → target 22\.00%, 4\.00 pts away, closer/);
  assert.equal(far.trend, "closer");
  const worse = smileProgress("atm", 0.12, band, 0.16);
  assert.equal(worse.trend, "farther");
  assert.match(worse.line, /farther/);
  const inBand = smileProgress("atm", 0.22, band, 0.16);
  assert.equal(inBand.trend, "inside");
  assert.match(inBand.line, /inside/);
  const pending = smileProgress("rr", null, { target: 0.04, low: 0.03, high: 0.05 }, 0.01);
  assert.match(pending.line, /now —/);
});

test("a case stacks the target curve and a reference, and places target + you markers", () => {
  const lesson = smileLesson(10008);
  const start = smileLessonStart(10008, lesson);
  const stacks = smileCaseStacks(lesson, start);
  assert.ok(stacks.some((c) => c.id === "target" && c.iv.length === 61));
  assert.ok(stacks.some((c) => c.id === "start"));
  const l2 = smileLesson(20008);
  const s2 = smileCaseStacks(l2, smileLessonStart(20008, l2));
  assert.ok(s2.some((c) => c.id === "calm" && c.label.includes("flat")));
  const targetReads = smileWingReads(
    lesson.answer.atmPct,
    lesson.answer.slope,
    lesson.answer.convexity,
    lesson.answer.days,
  );
  const you = smileWingReads(start.atmPct, start.slope, start.convexity, start.days);
  const marks = smileGoalMarkers(["atm"], targetReads, you, 100);
  assert.ok(
    marks.some(
      (m) =>
        m.role === "target" && m.tone === "atm" && Math.abs(m.volPct - lesson.answer.atmPct) < 1e-6,
    ),
  );
  assert.ok(marks.some((m) => m.role === "you" && Math.abs(m.volPct - start.atmPct) < 1e-6));
  const l2marks = smileGoalMarkers(
    ["putVol"],
    smileWingReads(l2.answer.atmPct, l2.answer.slope, l2.answer.convexity, l2.answer.days),
    null,
    100,
  );
  assert.ok(l2marks.every((m) => m.role === "target"));
  assert.ok(l2marks[0]!.strike < 100);
});

test("each free-knob step moves the tracked value (so the marker and distance line can move)", () => {
  for (const id of [10008, 20008, 30008, 40008, 50008]) {
    const lesson = smileLesson(id);
    const start = smileLessonStart(id, lesson);
    for (const ask of lesson.rows) {
      let moved = 0;
      for (const knob of ["vol", "slope", "convexity"] as const) {
        if (!lesson.free[knob]) continue;
        const pts = smileStepEffect(ask, knob, SMILE_KNOB_STEP[knob], start);
        moved = Math.max(moved, pts);
      }
      assert.ok(moved > 0.02, `case ${id} ${ask} only moved ${moved} pts`);
    }
  }
});
