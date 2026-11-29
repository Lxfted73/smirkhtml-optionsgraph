import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SMILE_KNOB_STEP,
  SMILE_LESSON,
  SMILE_LESSON_DAYS,
  priciestInVol,
  smileLesson,
  smileLessonInside,
  smileLessonStart,
  smileTaskLine,
  smileWingQuotes,
  smileWingReads,
} from "./smile-lesson.ts";
import { smileLiveCase, smileLiveStart } from "./case-live.ts";
import { SMILE_SHAPE_STORY, smileCaseStory } from "./case-stories.ts";
import { caseConstraint, hasKind } from "./case-constraints.ts";
import { MAX_SMILE_GHOSTS, pinSmileCurve, smileGhostLabel } from "./smile-compare.ts";
import { SMILE_SHAPES } from "./smile-shapes.ts";
import { deltaSnapTargets } from "./delta-snap.ts";
import { quoteAt } from "./black76.ts";
import type { PriceLevelId } from "./case-ranges.ts";

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];
const ids = (level: number, n = 400, stride = 23) => Array.from({ length: n }, (_, i) => level * 10000 + ((i * stride) % 10000));
const onGrid = (v: number, min: number, step: number) => Math.abs((v - min) / step - Math.round((v - min) / step)) < 1e-6;

describe("Smile lesson ladder", () => {
  it("starts flat and adds one knob at a time; days stay at 90", () => {
    assert.deepEqual(Object.keys(SMILE_LESSON[1].free), ["vol"]);
    assert.deepEqual(Object.keys(SMILE_LESSON[2].free), ["slope"]);
    assert.deepEqual(Object.keys(SMILE_LESSON[3].free), ["convexity"]);
    assert.deepEqual(Object.keys(SMILE_LESSON[4].free).sort(), ["convexity", "slope"]);
    assert.deepEqual(Object.keys(SMILE_LESSON[5].free).sort(), ["convexity", "slope", "vol"]);
    for (const level of LEVELS) {
      for (const id of ids(level, 60)) {
        const live = smileLiveCase(id);
        assert.equal(live.quiz.locks.days, SMILE_LESSON_DAYS);
        assert.ok(!live.free.days, `${id} frees days`);
        if (level === 1) {
          assert.equal(live.quiz.locks.slope, 0);
          assert.equal(live.quiz.locks.convexity, 0);
        }
        if (level === 2) assert.equal(live.quiz.locks.convexity, 0);
        if (level === 3) assert.equal(live.quiz.locks.slope, 0);
      }
    }
  });

  it("asks one question per level, with the rows the free knobs set", () => {
    assert.deepEqual(SMILE_LESSON[1].rows, ["atm"]);
    assert.deepEqual(SMILE_LESSON[2].rows, ["putOver"]);
    assert.deepEqual(SMILE_LESSON[3].rows, ["bf"]);
    assert.deepEqual(SMILE_LESSON[4].rows, ["rr", "bf"]);
    assert.deepEqual(SMILE_LESSON[5].rows, ["atm", "rr", "bf"]);
    for (const level of LEVELS) {
      for (const shape of SMILE_LESSON[level].shapes) {
        const line = smileTaskLine(level, shape);
        assert.match(line, /^Question: /);
        // No target numbers: only the 25Δ names may carry digits.
        assert.ok(!/\d/.test(line.replace(/25Δ|\(−25\)/g, "")), line);
      }
    }
  });

  it("the answer is on the slider grid, inside the travel and inside every band", () => {
    for (const level of LEVELS) {
      for (const id of ids(level)) {
        const l = smileLesson(id);
        const value = { vol: l.answer.atmPct, slope: l.answer.slope, convexity: l.answer.convexity };
        for (const knob of ["vol", "slope", "convexity"] as const) {
          const range = l.free[knob];
          if (!range) continue;
          assert.ok(value[knob] >= range.min - 1e-9 && value[knob] <= range.max + 1e-9, `${id} ${knob}`);
          assert.ok(onGrid(value[knob], range.min, SMILE_KNOB_STEP[knob]), `${id} ${knob} off grid ${value[knob]}`);
        }
        assert.ok(smileLessonInside(l, l.answer), `${id} answer outside`);
      }
    }
  });

  it("opens outside the band, on the grid", () => {
    for (const level of LEVELS) {
      for (const id of ids(level)) {
        const l = smileLesson(id);
        const s = smileLessonStart(id, l);
        assert.ok(!smileLessonInside(l, s), `${id} starts inside`);
        assert.deepEqual(smileLiveStart(id), { level, ...smileLessonStart(id, smileLesson(id, { earnings: hasKind(smileLiveCase(id).constraint, "earnings") })) });
      }
    }
  });

  it("every setting in the case travel still has a 25Δ put and call", () => {
    for (const level of LEVELS) {
      const l = smileLesson(level * 10000 + 7);
      const span = (k: "vol" | "slope" | "convexity", held: number) => {
        const r = l.free[k];
        return r ? Array.from({ length: 9 }, (_, i) => r.min + ((r.max - r.min) * i) / 8) : [held];
      };
      for (const v of span("vol", 32)) for (const a of span("slope", 0)) for (const b of span("convexity", 0)) {
        assert.ok(smileWingReads(v, a, b, SMILE_LESSON_DAYS).wingsOk, `L${level} v${v} a${a} b${b}`);
      }
    }
  });
});

describe("Smile shapes follow their stories", () => {
  it("crash fear tilts to puts, drought to calls, events and balanced bend both wings", () => {
    const seen = { crash: 0, drought: 0, event: 0, balanced: 0 };
    for (const level of [2, 3, 4, 5] as const) {
      for (const id of ids(level, 300)) {
        const live = smileLiveCase(id);
        const r = smileWingReads(live.input.atmPct, live.input.slope, live.input.convexity, live.input.days);
        if (live.shape === "crash") {
          seen.crash++;
          assert.ok(r.rr > 0 && r.putOver > 0, `${id} crash`);
        } else if (live.shape === "drought") {
          seen.drought++;
          assert.ok(r.rr < 0, `${id} drought`);
        } else if (live.shape === "event") {
          seen.event++;
          assert.ok(r.bf > 0.002, `${id} event bf ${r.bf}`);
        } else if (live.shape === "balanced") {
          seen.balanced++;
          assert.equal(live.quiz.rr.target, 0);
          assert.ok(live.quiz.rr.low < 0 && live.quiz.rr.high > 0);
        }
        assert.ok(smileCaseStory(id).includes(SMILE_SHAPE_STORY[live.shape].why), `${id} story`);
        if (hasKind(live.constraint, "earnings")) assert.notEqual(live.shape, "drought", `${id} drought with earnings`);
      }
    }
    for (const [shape, n] of Object.entries(seen)) assert.ok(n > 0, `${shape} never drawn`);
  });

  it("earnings inside the expiry bends both wings once curvature is a knob", () => {
    let n = 0;
    for (const level of [3, 4, 5] as const) {
      for (const id of ids(level, 300)) {
        if (!hasKind(caseConstraint("smile", id), "earnings")) continue;
        n++;
        assert.equal(smileLiveCase(id).shape, "event", String(id));
      }
    }
    assert.ok(n > 0);
  });

  it("story names fit a futures or earnings constraint line", () => {
    for (const level of LEVELS) {
      for (const id of ids(level, 200)) {
        const live = smileLiveCase(id);
        const story = smileCaseStory(id);
        if (hasKind(live.constraint, "futures")) assert.match(story, /futures/i, `${id}: ${story}`);
        if (hasKind(live.constraint, "earnings") && live.shape !== "event") assert.match(story, /earnings|report/i, `${id}: ${story}`);
        if (hasKind(live.constraint, "earnings")) assert.ok(!/Nothing special is expected/.test(story), `${id}: ${story}`);
      }
    }
  });

  it("stories never print a target", () => {
    for (const level of LEVELS) {
      for (const id of ids(level, 50)) {
        const story = smileCaseStory(id);
        const live = smileLiveCase(id);
        for (const k of live.quiz.rows) assert.ok(!story.includes((live.quiz[k].target * 100).toFixed(1)), `${id} ${story}`);
      }
    }
  });

  it("Smile constraint lines name the signed 25Δ wings and keep futures story-only", () => {
    const want = { "fixed-delta": /put Δ −0\.25.*call Δ \+0\.25/, futures: /only sets the scene/, earnings: /3-month expiry/ } as const;
    for (let s = 0; s < 600; s++) {
      const c = caseConstraint("smile", 30000 + s);
      for (const [kind, re] of Object.entries(want)) if (hasKind(c, kind as never)) assert.match(c.line, re);
    }
  });
});

describe("Wing reads", () => {
  it("25Δ put over ATM is butterfly plus half the risk reversal", () => {
    for (const [v, a, b] of [[22, -0.45, 0.35], [30, 0.3, 1], [15, 0, 0], [40, -0.9, 1.2]]) {
      const r = smileWingReads(v!, a!, b!, 90);
      assert.ok(Math.abs(r.putOver - (r.bf + r.rr / 2)) < 1e-12);
    }
    const flat = smileWingReads(20, 0, 0, 90);
    assert.ok(Math.abs(flat.rr) < 1e-12 && Math.abs(flat.bf) < 1e-12);
  });

  it("prices each marked strike at its own smile vol, puts as puts", () => {
    const input = { forward: 100, time: 90 / 365, rate: 0.04, dividend: 0.015, atm: 0.22, slope: -0.45, convexity: 0.35 };
    const q = smileWingQuotes(input);
    assert.deepEqual(q.map((x) => x.label), ["25Δ put (−25)", "ATM call", "25Δ call (+25)"]);
    const put = q[0]!;
    assert.equal(put.side, "put");
    assert.ok(put.strike < 100 && q[2]!.strike > 100);
    const ref = quoteAt(100, put.strike, input.time, input.rate, input.dividend, put.volPct / 100);
    assert.ok(Math.abs(put.price - ref.put) < 1e-12);
  });

  it("names the priciest tick in vol: the far put under crash fear, the far call under a drought scare", () => {
    const ticks = (atm: number, slope: number, convexity: number) =>
      deltaSnapTargets({ forward: 100, time: 90 / 365, atm, slope, convexity }).filter((t) => t.id !== "call-50");
    const crash = ticks(0.38, -0.9, 0.8);
    assert.equal(priciestInVol(crash, { forward: 100, atm: 0.38, slope: -0.9, convexity: 0.8 })!.label, "10Δ put (−10)");
    const dry = ticks(0.3, 0.35, 0.4);
    assert.equal(priciestInVol(dry, { forward: 100, atm: 0.3, slope: 0.35, convexity: 0.4 })!.label, "10Δ call (+10)");
  });
});

describe("Smile Compare and story shapes", () => {
  it("pins up to three distinct curves and labels them by what differs", () => {
    let g = pinSmileCurve([], { atmPct: 15, slope: 0, convexity: 0 }, 1);
    g = pinSmileCurve(g, { atmPct: 15, slope: 0, convexity: 0 }, 2);
    assert.equal(g.length, 1);
    g = pinSmileCurve(g, { atmPct: 38, slope: -0.9, convexity: 0.8 }, 3);
    g = pinSmileCurve(g, { atmPct: 30, slope: 0.35, convexity: 0.4 }, 4);
    g = pinSmileCurve(g, { atmPct: 40, slope: -0.15, convexity: 2.2 }, 5);
    assert.equal(g.length, MAX_SMILE_GHOSTS);
    assert.equal(g[0]!.iv.length, 61);
    assert.equal(smileGhostLabel({ atmPct: 15, slope: 0, convexity: 0 }, { atmPct: 38, slope: 0, convexity: 0 }), "ATM 15%");
    assert.equal(smileGhostLabel({ atmPct: 15, slope: 0, convexity: 0 }, { atmPct: 15, slope: 0, convexity: 0 }), "ATM 15% · α 0 · β 0");
  });

  it("offers calm and panic shapes, all with real 25Δ wings at 30 and 90 days", () => {
    const names = SMILE_SHAPES.map((s) => s.name);
    for (const want of ["Calm (flat)", "Crash fear", "Drought scare", "Earnings event"]) assert.ok(names.includes(want), want);
    for (const s of SMILE_SHAPES) for (const d of [30, 90]) assert.ok(smileWingReads(s.atmPct, s.slope, s.convexity, d).wingsOk, `${s.id} ${d}`);
  });
});
