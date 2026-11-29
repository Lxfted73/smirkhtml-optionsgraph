import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEF_FOLD_CHARS, foldDefinition } from "./fold-text.ts";
import {
  INSIDE_BREATHE_MS,
  INSIDE_FADE_IN_MS,
  INSIDE_FADE_OUT_MS,
  INSIDE_FADE_REDUCED_MS,
  INSIDE_MAX_HZ,
  insideGlowClass,
} from "./inside-pulse.ts";
import { TALE_ORDER, leverWhy, taleLabel, taleText, type LeverName } from "./price-stories.ts";
import { deltaSnapTargets, snapLabelOfId, snapNames, strikeForCallDelta } from "./delta-snap.ts";
import { deltaStrikes, d1d2, normCdf, smileVol } from "./black76.ts";
import { caseConstraint, hasKind } from "./case-constraints.ts";
import { forwardLiveCase, deltaLiveCase } from "./case-live.ts";
import { deltaCaseStory, forwardCaseStory, ivCaseStory, smileCaseStory } from "./case-stories.ts";

const LEVERS: LeverName[] = ["spot", "vol", "days", "rate", "div"];

describe("Price stories", () => {
  it("offers at least eight businesses, each with a label", () => {
    assert.ok(TALE_ORDER.length >= 8);
    for (const tale of TALE_ORDER) assert.ok(taleLabel(tale).length > 2, tale);
    const labels = TALE_ORDER.map(taleLabel).join(" ");
    for (const want of ["Airline", "Coffee", "farmer", "FX", "gas", "Copper"]) {
      assert.ok(labels.toLowerCase().includes(want.toLowerCase()), want);
    }
  });

  it("puts the band in every story and never mentions delta (Delta comes after Price)", () => {
    for (const tale of TALE_ORDER) {
      for (const full of [false, true]) {
        const text = taleText(tale, full, { low: "4.26", high: "4.85" });
        assert.ok(text.includes("4.26") && text.includes("4.85"), `${tale} ${full}`);
        assert.ok(!/delta|Δ/i.test(text), `${tale} mentions delta`);
        assert.ok(!/(you should|we recommend|buy now)/i.test(text), `${tale} reads like advice`);
      }
      for (const lever of LEVERS) {
        const why = leverWhy(tale, lever, "1", false, false);
        assert.ok(why.length > 20, `${tale} ${lever}`);
        assert.ok(!/delta|Δ/i.test(why), `${tale} ${lever} mentions delta`);
      }
    }
  });
});

describe("Delta snap names", () => {
  const input = { forward: 100, time: 60 / 365, atm: 0.25, slope: -0.45, convexity: 0.35 };

  it("names strikes below the forward as signed puts and above as signed calls", () => {
    assert.deepEqual(snapNames(0.75), { label: "25Δ put (−25)", tick: "25ΔP", side: "put" });
    assert.deepEqual(snapNames(0.9), { label: "10Δ put (−10)", tick: "10ΔP", side: "put" });
    assert.deepEqual(snapNames(0.25), { label: "25Δ call (+25)", tick: "25ΔC", side: "call" });
    assert.deepEqual(snapNames(0.5), { label: "50Δ call (+50)", tick: "50ΔC", side: "call" });
    assert.equal(snapLabelOfId("call-75"), "25Δ put (−25)");
    assert.equal(snapLabelOfId("atm"), "ATM");
  });

  it("the 25Δ put chip sits where forward put delta is −0.25, the same strike as the 75Δ call", () => {
    const t = deltaSnapTargets(input).find((x) => x.label === "25Δ put (−25)")!;
    assert.equal(t.id, "call-75");
    const put = deltaStrikes(input.forward, input.time, input.atm, input.slope, input.convexity, 0.25).putStrike;
    assert.ok(Math.abs(t.strike - put) < 1e-4 * input.forward, `${t.strike} vs ${put}`);
    const vol = smileVol(Math.log(t.strike / input.forward), input.atm, input.slope, input.convexity);
    const putDelta = normCdf(d1d2(input.forward, t.strike, input.time, vol).d1) - 1;
    assert.ok(Math.abs(putDelta + 0.25) < 1e-6, String(putDelta));
    assert.ok(t.strike < input.forward);
    assert.ok(strikeForCallDelta(0.25, input) > input.forward);
  });
});

describe("Inside glow", () => {
  it("breathes slowly, far from the 3–30 Hz photosensitive range", () => {
    assert.ok(INSIDE_BREATHE_MS >= 4000 && INSIDE_BREATHE_MS <= 6000);
    assert.ok(INSIDE_MAX_HZ < 3);
    const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    assert.match(css, /\.inside-glow-host::after\s*\{[^}]*animation:\s*inside-breathe 5s ease-in-out infinite/);
    const reduced = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    assert.match(reduced, /\.inside-glow-host::after\s*\{[^}]*animation:\s*none/);
  });

  it("stays on while inside, and Type mode's lit look replaces it", () => {
    assert.equal(insideGlowClass({ inside: false }), "inside-glow-host");
    assert.equal(insideGlowClass({ inside: true }), "inside-glow-host inside-breathe");
    assert.equal(insideGlowClass({ inside: true, pulse: true }), "inside-glow-host inside-breathe inside-enter");
    assert.equal(insideGlowClass({ inside: true, lit: true }), "inside-glow-host chart-lit");
  });

  it("fades out slowly on leaving the band (opacity transition on an always-breathing overlay)", () => {
    assert.ok(INSIDE_FADE_OUT_MS >= 1500 && INSIDE_FADE_OUT_MS <= 2000);
    assert.ok(INSIDE_FADE_IN_MS < INSIDE_FADE_OUT_MS);
    assert.ok(INSIDE_FADE_REDUCED_MS <= 200);
    const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    const host = css.match(/\.inside-glow-host::after\s*\{([^}]*)\}/)![1]!;
    assert.match(host, /opacity:\s*0;/);
    assert.match(host, new RegExp(`transition:\\s*opacity ${INSIDE_FADE_OUT_MS}ms ease-out`));
    assert.match(host, /position:\s*absolute/);
    assert.match(host, /pointer-events:\s*none/);
    const on = css.match(/\.inside-glow-host\.inside-breathe::after,\s*\.inside-glow-host\.chart-lit::after\s*\{([^}]*)\}/)![1]!;
    assert.match(on, /opacity:\s*1;/);
    assert.match(on, new RegExp(`transition:\\s*opacity ${INSIDE_FADE_IN_MS}ms ease-out`));
    const reduced = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    assert.match(reduced, new RegExp(`transition-duration:\\s*${INSIDE_FADE_REDUCED_MS}ms`));
    // The overlay keeps breathing while it fades, so re-entering mid-fade just transitions opacity back up.
    assert.doesNotMatch(css, /\.inside-breathe\s*\{[^}]*animation:/);
    // Both shared hosts are positioned for the overlay (CaseMark relative, ChartDock sticky / md:relative).
    const ui = readFileSync(new URL("../components/desk-ui.tsx", import.meta.url), "utf8");
    assert.match(ui, /"relative mb-4 rounded-card[^"]*" \+ insideGlowClass/);
    assert.match(ui, /"sticky [^"]*md:relative[^"]*" \+/);
  });
});

describe("Folded definitions", () => {
  it("keeps short ones whole and folds long ones after two sentences", () => {
    assert.equal(foldDefinition("Short. Text."), null);
    const long = "One. Two. " + "Three is long. ".repeat(40);
    assert.ok(long.length > DEF_FOLD_CHARS);
    const fold = foldDefinition(long)!;
    assert.equal(fold.lead, "One. Two.");
    assert.ok(fold.rest.startsWith("Three"));
    assert.equal(`${fold.lead} ${fold.rest}`, long.trim());
  });
});

describe("Case stories match the live case", () => {
  it("Forward 30008 (futures) says the forward sits at spot, not above or below", () => {
    assert.ok(hasKind(forwardLiveCase(30008).constraint, "futures"));
    const story = forwardCaseStory(30008);
    assert.ok(/at spot/.test(story), story);
    assert.ok(!/(above|below) spot/.test(story), story);
  });

  it("no futures Forward story claims a carry direction; no story says tenor", () => {
    for (let level = 1; level <= 5; level++) {
      for (let s = 0; s < 10000; s += 37) {
        const id = level * 10000 + s;
        const f = forwardCaseStory(id);
        if (hasKind(forwardLiveCase(id).constraint, "futures")) assert.ok(!/(above|below) spot/.test(f), `${id}: ${f}`);
        for (const story of [f, deltaCaseStory(id), ivCaseStory(id), smileCaseStory(id)]) {
          assert.ok(!/tenor/i.test(story), `${id}: ${story}`);
        }
      }
    }
  });

  it("a 7-day earnings Delta case reads as short-dated", () => {
    let seen = 0;
    for (let s = 0; s < 3000 && seen < 5; s++) {
      const id = 40000 + s;
      const live = deltaLiveCase(id);
      if (!hasKind(live.constraint, "earnings")) continue;
      seen++;
      assert.ok(/time to expiry is short/.test(deltaCaseStory(id)), `${id}: ${deltaCaseStory(id)}`);
    }
    assert.ok(seen > 0);
  });

  it("words fixed-delta for the page: the Delta case’s own delta, the IV call", () => {
    for (let s = 0; s < 400; s++) {
      const d = deltaLiveCase(30000 + s).constraint;
      if (hasKind(d, "fixed-delta")) assert.match(d.line, /Fixed delta: the strike to land is the \d\dΔ (put|call) \((put|call) Δ [−+]0\.\d\d\)/);
      const iv = caseConstraint("iv", 30000 + s);
      if (hasKind(iv, "fixed-delta")) assert.match(iv.line, /25-delta call \(call Δ \+0\.25\)/);
    }
  });
});

describe("Terms in nav order", () => {
  const read = (f: string) => readFileSync(new URL(`../routes/${f}`, import.meta.url), "utf8");
  it("Forward defines tenor first; Delta, Price and IV only refresh it", () => {
    assert.match(read("index.tsx"), /term: "Tenor",\s*def: "Only a length of time: how long until expiry\. A 3-month tenor ends in 3 months/);
    assert.match(read("delta.tsx"), /term: "Tenor \(from Forward\)"/);
    assert.match(read("price.tsx"), /term: "Tenor \(from Forward\)"/);
    assert.match(read("iv.tsx"), /The tenor \(from Forward\)/);
  });
  it("Price defines vol before Delta and IV lean on it", () => {
    assert.match(read("price.tsx"), /term: "Vol \(σ\)"/);
  });
});
