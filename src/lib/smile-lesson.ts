/**
 * Smile cases, as the page plays them (the live layer over the raw `smileInputs` generator,
 * which stays unchanged so case files and the schema do not move).
 *
 * The ladder starts flat and bends one knob at a time, and each case asks one question:
 * The ladder first teaches reading the current smile, then the sentiment in its shape:
 *   L1  flat curve, only the ATM level moves            → ATM vol (the level priced now)
 *   L2  skew (α) only, curvature held at 0             → 25Δ put vol (the vol at a named strike)
 *   L3  curvature (β) only, skew held at 0             → butterfly (both wings bid: event/tail fear)
 *   L4  skew and curvature, level held                 → risk reversal and butterfly (sentiment)
 *   L5  all three knobs                                → level, risk reversal and butterfly
 * L1–L2 are "read the curve as it is"; L3–L5 are "read the sentiment the shape implies".
 * Days are held at 90 (a 3-month tenor) in every case, so the 25Δ strikes do not slide while
 * you work. This is a deliberate exception to "a harder level never re-holds a lever": each
 * Smile level isolates the knob it teaches. Shapes come from a story (crash fear, drought
 * scare, earnings event, balanced wings), seeded at offset 404; starts at offset 405.
 */
import { d1d2, deltaStrikes, normCdf, quoteAt, smileVol } from "./black76.ts";
import { levelOfCase } from "./case-number.ts";
import {
  SMILE_TOLERANCE,
  type PriceLevelId,
  type Range,
  type SmileLeverKey,
} from "./case-ranges.ts";

export type SmileShape = "flat" | "crash" | "drought" | "event" | "balanced";
export type SmileAsk = "atm" | "putVol" | "putOver" | "rr" | "bf";
export type SmileKnob = "vol" | "slope" | "convexity";

export const SMILE_LESSON_DAYS = 90;
export const SMILE_LESSON_OFFSET = 404;
export const SMILE_LESSON_START_OFFSET = 405;
export const SMILE_KNOB_STEP: Record<SmileKnob, number> = {
  vol: 0.5,
  slope: 0.01,
  convexity: 0.05,
};

const r = (min: number, max: number): Range => ({ min, max });

export type SmileLessonLevel = {
  free: Partial<Record<SmileKnob, Range>>;
  rows: SmileAsk[];
  shapes: SmileShape[];
};

export const SMILE_LESSON: Record<PriceLevelId, SmileLessonLevel> = {
  1: { free: { vol: r(12, 40) }, rows: ["atm"], shapes: ["flat"] },
  2: { free: { slope: r(-1, 0.4) }, rows: ["putVol"], shapes: ["crash", "drought"] },
  3: { free: { convexity: r(0, 2.5) }, rows: ["bf"], shapes: ["event"] },
  4: {
    free: { slope: r(-1, 0.4), convexity: r(0, 1.8) },
    rows: ["rr", "bf"],
    shapes: ["crash", "drought", "event", "balanced"],
  },
  5: {
    free: { vol: r(10, 45), slope: r(-1.1, 0.4), convexity: r(0, 1.5) },
    rows: ["atm", "rr", "bf"],
    shapes: ["crash", "drought", "event", "balanced"],
  },
};

/** Row labels. Defined in the page’s terms list at first use. */
export const SMILE_ASK_LABEL: Record<SmileAsk, string> = {
  atm: "ATM vol",
  putVol: "25Δ put vol",
  putOver: "25Δ put vol minus ATM",
  rr: "Risk reversal (25Δ put − 25Δ call)",
  bf: "Butterfly (wings over ATM)",
};

export type SmileWingReads = {
  atm: number;
  skew90: number;
  putStrike: number;
  callStrike: number;
  putVol: number;
  callVol: number;
  /** 25Δ put vol minus 25Δ call vol. Positive when puts are richer (crash fear). */
  rr: number;
  /** Average of the 25Δ put and call vols, minus ATM vol. Positive when both wings are bid. */
  bf: number;
  /** 25Δ put vol minus ATM vol. Always equals bf + rr/2. */
  putOver: number;
  /**
   * False when the curve is so steep that no strike has a 25Δ call (or put): with
   * σ(k) = σATM + α·k + β·k², a large β makes far wings so rich that call delta never falls to
   * 0.25. Case travel is chosen so this never happens; free practice can reach it.
   */
  wingsOk: boolean;
};

/** Reads at the 25Δ wings, per $100 of forward. Vols are decimals (0.22 = 22%). */
export function smileWingReads(
  atmPct: number,
  slope: number,
  convexity: number,
  days: number,
  forward = 100,
): SmileWingReads {
  const atm = atmPct / 100;
  const time = Math.max(days, 1) / 365;
  const marks = deltaStrikes(forward, time, atm, slope, convexity, 0.25);
  const putVol = smileVol(Math.log(marks.putStrike / forward), atm, slope, convexity);
  const callVol = smileVol(Math.log(marks.callStrike / forward), atm, slope, convexity);
  const skew90 = smileVol(Math.log(0.9), atm, slope, convexity) - atm;
  return {
    atm,
    skew90,
    putStrike: marks.putStrike,
    callStrike: marks.callStrike,
    putVol,
    callVol,
    rr: putVol - callVol,
    bf: (putVol + callVol) / 2 - atm,
    putOver: putVol - atm,
    wingsOk:
      Math.abs(normCdf(d1d2(forward, marks.callStrike, time, callVol).d1) - 0.25) < 0.005 &&
      Math.abs(normCdf(-d1d2(forward, marks.putStrike, time, putVol).d1) - 0.25) < 0.005,
  };
}

/** Band half-width for a row. Butterfly moves less per knob step, so its band is half as wide. */
export function smileAskTolerance(level: PriceLevelId, ask: SmileAsk): number {
  return ask === "bf" ? SMILE_TOLERANCE[level] / 2 : SMILE_TOLERANCE[level];
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function onGrid(rand: () => number, range: Range, step: number): number {
  const steps = Math.round((range.max - range.min) / step);
  return Number((range.min + Math.floor(rand() * (steps + 1)) * step).toFixed(4));
}

/** Where a story puts each knob, before it is snapped onto the slider grid. */
const SHAPE_DRAW: Record<SmileShape, Partial<Record<SmileKnob, Range>>> = {
  flat: { vol: r(12, 40) },
  crash: { vol: r(18, 40), slope: r(-0.95, -0.2), convexity: r(0.1, 1.2) },
  drought: { vol: r(18, 36), slope: r(0.1, 0.4), convexity: r(0.1, 1) },
  event: { vol: r(20, 40), slope: r(-0.3, 0), convexity: r(1, 2.4) },
  balanced: { vol: r(14, 30), convexity: r(0.6, 2.4) },
};

/** Value a held knob shows at this level (ATM drawn per case; skew/curvature at 0 when held). */
const HELD_VOL = r(16, 32);

/** On-grid α nearest to a zero risk reversal for this level, β and days (bisection, then snap). */
export function slopeForZeroRr(
  atmPct: number,
  convexity: number,
  days: number,
  range: Range,
): number {
  let lo = range.min;
  let hi = range.max;
  const rrAt = (a: number) => smileWingReads(atmPct, a, convexity, days).rr;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    // rr falls as α rises (α > 0 lifts the call wing).
    if (rrAt(mid) > 0) lo = mid;
    else hi = mid;
  }
  const step = SMILE_KNOB_STEP.slope;
  const snap = (v: number) =>
    Math.min(
      range.max,
      Math.max(
        range.min,
        Number((range.min + Math.round((v - range.min) / step) * step).toFixed(4)),
      ),
    );
  const a = snap(lo);
  const b = snap(lo + step);
  return Math.abs(rrAt(a)) <= Math.abs(rrAt(b)) ? a : b;
}

export type SmileLesson = {
  level: PriceLevelId;
  shape: SmileShape;
  free: Partial<Record<SmileLeverKey, Range>>;
  /** The hidden setting the bands are drawn around (on the slider grid). */
  answer: { atmPct: number; slope: number; convexity: number; days: number };
  rows: SmileAsk[];
  bands: Record<SmileAsk, { target: number; low: number; high: number }>;
  locks: { atmPct?: number; slope?: number; convexity?: number; days: number };
};

export function smileLesson(caseId: number, opts: { earnings?: boolean } = {}): SmileLesson {
  const level = levelOfCase(caseId) as PriceLevelId;
  const plan = SMILE_LESSON[level];
  const rand = rng(caseId * 1000 + SMILE_LESSON_OFFSET);
  let shape = plan.shapes[Math.floor(rand() * plan.shapes.length)]!;
  if (opts.earnings) {
    // Earnings inside the expiry bids both wings once curvature is a knob. A crop scare is a
    // commodity story with no earnings, so an earnings case tilts to puts instead.
    if (plan.free.convexity && plan.shapes.includes("event")) shape = "event";
    else if (shape === "drought") shape = "crash";
  }
  const draw = SHAPE_DRAW[shape];
  const days = SMILE_LESSON_DAYS;
  const pickKnob = (knob: SmileKnob, held: number): number => {
    const range = plan.free[knob];
    if (!range) return held;
    const want = draw[knob] ?? range;
    const lo = Math.max(range.min, want.min);
    const hi = Math.min(range.max, want.max);
    // Snap the story range onto the slider lattice that starts at range.min.
    const step = SMILE_KNOB_STEP[knob];
    const first = range.min + Math.ceil((lo - range.min) / step - 1e-9) * step;
    return onGrid(rand, { min: Number(first.toFixed(4)), max: hi }, step);
  };
  const heldVol = onGrid(rand, HELD_VOL, SMILE_KNOB_STEP.vol);
  const atmPct = pickKnob("vol", heldVol);
  const convexity = pickKnob("convexity", 0);
  let slope = pickKnob("slope", 0);
  if (shape === "balanced" && plan.free.slope)
    slope = slopeForZeroRr(atmPct, convexity, days, plan.free.slope);
  const reads = smileWingReads(atmPct, slope, convexity, days);
  const band = (ask: SmileAsk) => {
    const target = shape === "balanced" && ask === "rr" ? 0 : reads[ask];
    const tol = smileAskTolerance(level, ask);
    return { target, low: target - tol, high: target + tol };
  };
  const locks: SmileLesson["locks"] = { days };
  if (!plan.free.vol) locks.atmPct = atmPct;
  if (!plan.free.slope) locks.slope = slope;
  if (!plan.free.convexity) locks.convexity = convexity;
  return {
    level,
    shape,
    free: { ...plan.free },
    answer: { atmPct, slope, convexity, days },
    rows: plan.rows,
    bands: {
      atm: band("atm"),
      putVol: band("putVol"),
      putOver: band("putOver"),
      rr: band("rr"),
      bf: band("bf"),
    },
    locks,
  };
}

export function smileLessonInside(
  lesson: Pick<SmileLesson, "rows" | "bands">,
  s: { atmPct: number; slope: number; convexity: number; days: number },
): boolean {
  const now = smileWingReads(s.atmPct, s.slope, s.convexity, s.days);
  return lesson.rows.every((k) => now[k] >= lesson.bands[k].low && now[k] <= lesson.bands[k].high);
}

/** Seeded start on the slider grid with every asked row outside its band when possible. */
export function smileLessonStart(caseId: number, lesson: SmileLesson) {
  const rand = rng(caseId * 1000 + SMILE_LESSON_START_OFFSET);
  const base = { ...lesson.answer };
  const draw = () => {
    const s = { ...base };
    for (const knob of ["vol", "slope", "convexity"] as const) {
      const range = lesson.free[knob];
      if (!range) continue;
      const v = onGrid(rand, range, SMILE_KNOB_STEP[knob]);
      if (knob === "vol") s.atmPct = v;
      else if (knob === "slope") s.slope = v;
      else s.convexity = v;
    }
    return s;
  };
  const allOut = (s: typeof base) => {
    const now = smileWingReads(s.atmPct, s.slope, s.convexity, s.days);
    return lesson.rows.every((k) => now[k] < lesson.bands[k].low || now[k] > lesson.bands[k].high);
  };
  let fallback: typeof base | null = null;
  for (let i = 0; i < 32; i++) {
    const s = draw();
    if (allOut(s)) return s;
    if (!fallback && !smileLessonInside(lesson, s)) fallback = s;
  }
  if (fallback) return fallback;
  // Corners of the free travel.
  const knobs = (["vol", "slope", "convexity"] as const).filter((k) => lesson.free[k]);
  for (let mask = 0; mask < 1 << knobs.length; mask++) {
    const s = { ...base };
    knobs.forEach((k, i) => {
      const range = lesson.free[k]!;
      const v = mask & (1 << i) ? range.max : range.min;
      if (k === "vol") s.atmPct = v;
      else if (k === "slope") s.slope = v;
      else s.convexity = v;
    });
    if (!smileLessonInside(lesson, s)) return s;
  }
  return base;
}

const t = (a: number, b: number) => `${a} and ${b}`;

/** Reason line under each Smile lever in a case: why it is free in this travel, or why it is held. */
export function smileLessonWhy(
  level: PriceLevelId,
  lever: SmileLeverKey,
  locks: SmileLesson["locks"],
): string {
  const range = lever === "days" ? undefined : SMILE_LESSON[level].free[lever];
  if (lever === "days") {
    return `Held at ${locks.days} days (a 3-month tenor), so the 25Δ strikes stay put while you work. In free practice, days move the 25Δ strikes but not the curve.`;
  }
  if (lever === "vol") {
    if (range)
      return `The level lifts or lowers the whole curve. ATM vol stays between ${t(range.min, range.max)}%.`;
    return `Held at ${locks.atmPct}% so only the shape changes. Level 5 frees the level again.`;
  }
  if (lever === "slope") {
    if (range)
      return `Skew tilts the curve around ATM: negative α lifts the put side (left), positive lifts the call side (right). α stays between ${t(range.min, range.max)}.`;
    return level === 1
      ? "Held at 0: the curve starts flat. Level 2 frees skew."
      : "Held at 0 so you see curvature on its own. Level 4 frees skew with it.";
  }
  if (range)
    return `Curvature bends both wings up. β stays between ${t(range.min, range.max)}; much more and the far wings get so rich that no strike has a 25Δ call.`;
  return "Held at 0: no bend yet. Level 3 frees curvature.";
}

/** One question per case, in plain words. Never names the target number. */
export function smileTaskLine(level: PriceLevelId, shape: SmileShape): string {
  if (level === 1)
    return "Question: how high is the flat line? Move the ATM level until ATM vol lands in the band.";
  if (level === 2)
    return shape === "drought"
      ? "Question: what vol is sitting at the 25Δ put? Tilt the skew (α) until that strike's vol lands in the band. With calls richer, the put can sit under ATM."
      : "Question: what vol is sitting at the 25Δ put? Tilt the skew (α) until that strike's vol lands in the band.";
  if (level === 3)
    return "Question: are both wings bid over ATM? Add curvature (β) until the butterfly (the wing-over-ATM bend) lands in the band.";
  if (level === 4)
    return shape === "balanced"
      ? "Question: can the tilt be flat on a bent curve? Make the risk reversal (25Δ put vol minus 25Δ call vol) zero, inside its band, and land the butterfly."
      : "Question: what sentiment is in the shape? Skew (α) mostly sets the risk reversal (puts vs calls) and curvature (β) mostly sets the butterfly (both wings).";
  return "Question: build the whole smile: the ATM level the market is pricing now, the tilt (risk reversal) and the wing bend (butterfly).";
}

export type SmileWingQuote = {
  id: "put-25" | "atm" | "call-25";
  label: string;
  side: "put" | "call";
  strike: number;
  volPct: number;
  /** Black-76 price of that option at its own smile vol, per share. */
  price: number;
};

/**
 * The marked strikes with their option price: the 25Δ put (a put, white), ATM (a call), and the
 * 25Δ call (brass). Links the vol curve back to Delta (strike names) and IV (vol → price).
 */
export function smileWingQuotes(input: {
  forward: number;
  time: number;
  rate: number;
  dividend: number;
  atm: number;
  slope: number;
  convexity: number;
}): SmileWingQuote[] {
  const { forward, time, rate, dividend, atm, slope, convexity } = input;
  const marks = deltaStrikes(forward, time, atm, slope, convexity, 0.25);
  const at = (strike: number) => smileVol(Math.log(strike / forward), atm, slope, convexity);
  const row = (
    id: SmileWingQuote["id"],
    label: string,
    side: "put" | "call",
    strike: number,
  ): SmileWingQuote => {
    const vol = at(strike);
    const q = quoteAt(forward, strike, time, rate, dividend, vol);
    return { id, label, side, strike, volPct: vol * 100, price: side === "put" ? q.put : q.call };
  };
  return [
    row("put-25", "25Δ put (−25)", "put", marks.putStrike),
    row("atm", "ATM call", "call", forward),
    row("call-25", "25Δ call (+25)", "call", marks.callStrike),
  ];
}

/** Of a set of labelled strikes, the one with the highest smile vol (the priciest in vol terms). */
export function priciestInVol(
  ticks: readonly { label: string; strike: number }[],
  input: { forward: number; atm: number; slope: number; convexity: number },
): { label: string; volPct: number } | null {
  let best: { label: string; volPct: number } | null = null;
  for (const tick of ticks) {
    const volPct =
      smileVol(Math.log(tick.strike / input.forward), input.atm, input.slope, input.convexity) *
      100;
    if (!best || volPct > best.volPct + 1e-9) best = { label: tick.label, volPct };
  }
  return best;
}
