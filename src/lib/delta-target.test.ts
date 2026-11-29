import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DELTA_TARGET_POOL,
  SNAPPABLE_LEVELS,
  deltaFixedLine,
  deltaTargetName,
  deltaTargetRatio,
  deltaTargetSigned,
  deltaTaskLine,
  isSnappable,
  strikeForDelta,
} from "./delta-target.ts";
import { deltaAsk, deltaCase } from "./cases.ts";
import { deltaLiveCase, deltaLiveStart } from "./case-live.ts";
import { deltaCaseStory } from "./case-stories.ts";
import { deltaTypeSteps } from "./page-type-steps.ts";
import { hasKind } from "./case-constraints.ts";
import { d1d2, deltaStrikes, forwardPrice, normCdf, smileVol } from "./black76.ts";
import type { PriceLevelId } from "./case-ranges.ts";

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];
const ids = (level: number, n = 600) => Array.from({ length: n }, (_, i) => level * 10000 + ((i * 17) % 10000));

describe("Delta case targets by level", () => {
  it("L1–L2 ask only for snappable deltas; L3–L5 only for non-snappable ones", () => {
    for (const level of LEVELS) {
      for (const t of DELTA_TARGET_POOL[level]) {
        assert.equal(isSnappable(t), SNAPPABLE_LEVELS.includes(level), `${level} ${deltaTargetName(t)}`);
      }
      for (const id of ids(level)) {
        const t = deltaAsk(id);
        assert.ok(DELTA_TARGET_POOL[level].some((p) => p.side === t.side && p.delta === t.delta), `${id}`);
        assert.equal(isSnappable(t), level <= 2, `${id} ${deltaTargetName(t)}`);
      }
    }
  });
  it("higher levels never use 10/25/50/75/90", () => {
    for (const level of [3, 4, 5] as PriceLevelId[]) {
      for (const t of DELTA_TARGET_POOL[level]) {
        assert.ok(![10, 25, 50, 75, 90].includes(Math.round(t.delta * 100)), deltaTargetName(t));
      }
    }
  });
  it("every level mixes puts and calls, and each pool entry is actually drawn", () => {
    for (const level of LEVELS) {
      const seen = new Set(ids(level).map((id) => deltaTargetName(deltaAsk(id))));
      assert.ok([...seen].some((n) => n.endsWith("put")), `${level} puts`);
      assert.ok([...seen].some((n) => n.endsWith("call")), `${level} calls`);
      assert.equal(seen.size, DELTA_TARGET_POOL[level].length, `${level}: ${[...seen].join(", ")}`);
    }
  });
  it("30k is no longer all puts", () => {
    const sides = new Set(ids(3).map((id) => deltaAsk(id).side));
    assert.deepEqual([...sides].sort(), ["call", "put"]);
  });
  it("is deterministic and leaves the drawn levers alone", () => {
    for (const id of [10003, 21872, 30421, 45555, 59999]) assert.deepEqual(deltaAsk(id), deltaAsk(id));
  });
  it("every asked strike sits on the 70–130% chart, with room", () => {
    for (const level of LEVELS) {
      for (const id of ids(level)) {
        const live = deltaLiveCase(id);
        assert.ok(live.target >= 0.715 && live.target <= 1.285, `${id} ${deltaTargetName(live.ask)} ${live.target}`);
      }
    }
  });
});

describe("strike for a delta", () => {
  it("matches the old 25Δ solver for the 25Δ put and call", () => {
    const time = 45 / 365;
    const f = forwardPrice(100, 0.04, 0.015, time);
    const old = deltaStrikes(f, time, 0.22, -0.45, 0.35, 0.25);
    assert.ok(Math.abs(strikeForDelta({ side: "put", delta: 0.25 }, f, time, 0.22, -0.45, 0.35) - old.putStrike) < 1e-6);
    assert.ok(Math.abs(strikeForDelta({ side: "call", delta: 0.25 }, f, time, 0.22, -0.45, 0.35) - old.callStrike) < 1e-6);
  });
  it("hits the asked forward delta for puts and calls at every pool delta", () => {
    for (const level of LEVELS) {
      for (const t of DELTA_TARGET_POOL[level]) {
        for (const [days, atm, slope] of [[7, 0.1, 0.2], [180, 0.5, -1.1], [60, 0.22, -0.45]] as const) {
          const time = days / 365;
          const f = forwardPrice(100, 0.04, 0.015, time);
          const k = strikeForDelta(t, f, time, atm, slope, 0.35);
          const vol = smileVol(Math.log(k / f), atm, slope, 0.35);
          const { d1 } = d1d2(f, k, time, vol);
          const got = t.side === "put" ? normCdf(-d1) : normCdf(d1);
          assert.ok(Math.abs(got - t.delta) < 1e-6, `${deltaTargetName(t)} ${days}d: ${got}`);
          assert.ok(t.side === "call" ? k > f : k < f * 1.2);
        }
      }
    }
  });
  it("the case target is the asked strike at the drawn inputs", () => {
    for (const id of [10003, 21872, 30421, 45555, 59999]) {
      const q = deltaCase(id);
      const live = deltaLiveCase(id);
      assert.deepEqual(q.ask, live.ask);
      const v = deltaTargetRatio(live.ask, live.input.days, live.input.atmPct, live.input.slope, live.ratePct, live.divPct);
      assert.ok(Math.abs(v - live.target) < 1e-12);
      if (live.ask.side === "call") assert.ok(live.target > 1);
    }
  });
});

describe("Delta wording follows the asked delta and never prints the answer", () => {
  it("task, story, steps and constraint name the asked delta", () => {
    for (const level of LEVELS) {
      for (const id of ids(level, 120)) {
        const live = deltaLiveCase(id);
        const name = deltaTargetName(live.ask);
        const task = deltaTaskLine(level, live.ask);
        assert.match(task, new RegExp(`the ${name}\\)`));
        assert.ok(task.includes(deltaTargetSigned(live.ask)));
        assert.match(task, level <= 2 ? /A snap chip sits on/ : /No snap chip sits on/);
        assert.ok(deltaCaseStory(id).includes(`Find the ${name}`), `${id} story`);
        if (hasKind(live.constraint, "fixed-delta")) {
          assert.ok(live.constraint.line.includes(deltaFixedLine(live.ask)), `${id} constraint`);
          assert.doesNotMatch(live.constraint.line, /this case’s delta/);
        }
        const steps = deltaTypeSteps({ free: ["ATM vol %"], ask: live.ask }).map((s) => s.body).join(" ");
        assert.ok(steps.includes(deltaTargetSigned(live.ask)));
        const pctText = (live.target * 100).toFixed(1);
        assert.ok(!steps.includes(pctText + "%") && !task.includes(pctText + "%"), `${id} leaks ${pctText}`);
      }
    }
  });
  it("the Delta page reads the reader slider as a reader, not a lever", () => {
    const page = readFileSync(new URL("../routes/delta.tsx", import.meta.url), "utf8");
    assert.match(page, /label="Read at strike \(doesn't change the curve\)"/);
    assert.match(page, /data-testid="delta-case-levers"/);
    assert.match(page, /targetDelta=\{caseOn \? deltaTargetValue\(live\.ask\) : undefined\}/);
    const ui = readFileSync(new URL("../components/desk-ui.tsx", import.meta.url), "utf8");
    assert.match(ui, /y=\{model\.probe\.forwardCallDelta\}/);
    assert.match(ui, /y=\{model\.probe\.forwardPutDelta\}/);
  });
  it("Delta buttons are compact on phones (36px) but keep md 44px", () => {
    const page = readFileSync(new URL("../routes/delta.tsx", import.meta.url), "utf8");
    assert.match(page, /<ModeTabs mode=\{mode\} onChange=\{setMode\} compact \/>/);
    assert.match(page, /"min-h-9 rounded-full border text-sm md:min-h-11 "/);
    assert.match(page, /dense\s/);
    const snap = readFileSync(new URL("../components/inspection-snap.tsx", import.meta.url), "utf8");
    assert.match(snap, /dense \? "min-h-9 shrink-0/);
  });
});

describe("Delta live starts", () => {
  it("a live case starts outside its band unless an earnings pin leaves too little room", () => {
    let inherent = 0;
    for (const level of LEVELS) {
      for (const id of ids(level, 400)) {
        const live = deltaLiveCase(id);
        const s = deltaLiveStart(id);
        const v = deltaTargetRatio(live.ask, s.days, s.atmPct, s.slope, live.ratePct, live.divPct);
        if (v < live.low || v > live.high) continue;
        // Inside at the start: only allowed when the case is earnings-pinned (7 days, and from L3 vol held too), which
        // leaves too little room for any pool delta (this was already true of the old 25Δ put).
        assert.ok(live.constraint.kinds.includes("earnings"), `${id} ${deltaTargetName(live.ask)} starts inside`);
        inherent++;
      }
    }
    // Pre-existing (the old 25Δ put had it too): about a quarter of cases are earnings-pinned this way.
    assert.ok(inherent < 700, `${inherent}`);
  });
});

describe("Presets stay out of the case path", () => {
  const pages: [string, string][] = [
    ["routes/delta.tsx", "DeltaPresetRow"],
    ["routes/price.tsx", "PricePresetRow"],
    ["routes/index.tsx", "ForwardPresetRow"],
    ["routes/probe.tsx", "ProbePresetRow"],
  ];
  for (const [file, row] of pages) {
    it(`${file}: with a case on, ${row} sits in a collapsed Examples slot after the levers`, () => {
      const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      assert.ok(text.includes("PresetSlot"), file);
      const guide = text.indexOf("<Guide");
      const lastRow = text.lastIndexOf(`<${row}`);
      const firstRow = text.indexOf(`<${row}`);
      // Every preset row is wrapped in a PresetSlot.
      const slots = text.split("<PresetSlot").length - 1;
      const rows = text.split(`<${row}`).length - 1;
      assert.equal(slots, rows, file);
      // The case-on slot is the last thing before the Guide, after every slider and the type panel.
      const lastSlider = Math.max(text.lastIndexOf("<SliderField", guide), text.lastIndexOf("<TypePanel", guide));
      assert.ok(lastRow > lastSlider && lastRow < guide, file);
      if (firstRow !== lastRow) assert.match(text.slice(firstRow - 120, firstRow), /!caseOn/);
    });
  }
  it("the case slot is a closed details disclosure labelled Examples", () => {
    const ui = readFileSync(new URL("../components/desk-ui.tsx", import.meta.url), "utf8");
    const at = ui.indexOf("export function PresetSlot");
    const body = ui.slice(at, at + 900);
    assert.match(body, /<details data-testid="case-examples"/);
    assert.doesNotMatch(body, /<details[^>]*\bopen\b/);
    assert.match(body, /Examples/);
  });
});

describe("Definitions collapse from where you are", () => {
  const ui = readFileSync(new URL("../components/desk-ui.tsx", import.meta.url), "utf8");
  const jump = readFileSync(new URL("./help-jump.ts", import.meta.url), "utf8");
  it("the Guide's Definitions is a disclosure, open by default, with a sticky Hide bar", () => {
    assert.match(ui, /<details\s+id="definitions"/);
    assert.match(ui, /el\.open = true/);
    assert.match(ui, /<HideBar label="Hide definitions" testId="definitions" \/>/);
  });
  it("every lever Definition and readout row has a Hide bar", () => {
    assert.match(ui, /<HideBar label="Hide definition" testId=\{`definition-\$\{id\}`\} \/>/);
    assert.match(ui, /<HideBar label="Hide" testId=\{`readout-\$\{id\}`\} \/>/);
    const notes = readFileSync(new URL("../components/deeper-notes.tsx", import.meta.url), "utf8");
    assert.match(notes, /<HideBar label="Hide deeper notes"/);
  });
  it("the Hide bar is sticky above the bottom safe area and collapses then reveals the header", () => {
    const at = ui.indexOf("export function HideBar");
    const body = ui.slice(at, at + 1200);
    assert.match(body, /sticky bottom-\[calc\(0\.5rem\+env\(safe-area-inset-bottom\)\)\]/);
    assert.match(body, /min-h-10/);
    assert.match(body, /collapseAndReveal\(event\.currentTarget\)/);
    assert.match(jump, /details\.open = false/);
    assert.match(jump, /stickyTopClearance\(\)/);
    assert.match(jump, /visualViewport/);
  });
});
