/**
 * Live case views: raw generator inputs plus the seeded constraint.
 * Pages and starts should use these when a constraint can change locks or the target.
 * priceInputs / priceCase / etc. stay the raw draws, so existing range tests and
 * the Price scenario-line mapping (offset 202) do not move.
 */
import { deltaTargetRatio, deltaFixedLine, DELTA_FIXED_GENERIC, type DeltaTarget } from "./delta-target.ts";
import { deltaStrikes, forwardPrice, quoteAt } from "./black76.ts";
import {
  caseConstraint,
  hasKind,
  priceCaseConstraint,
  type ConstraintKind,
  type ConstraintPage,
  type ConstraintPick,
} from "./case-constraints.ts";
import {
  DELTA_CASE,
  DELTA_TOLERANCE,
  deltaRange,
  FORWARD_CASE,
  FORWARD_OPEN,
  FORWARD_STEPS,
  FORWARD_TOLERANCE,
  IV_CASE,
  IV_OPEN,
  IV_TOLERANCE,
  PRICE_CASE,
  SMILE_CASE,
  forwardDivTravel,
  type Range,
  snapToGrid,
} from "./case-ranges.ts";
import {
  PRICE_TOLERANCE,
  atmCall,
  deltaCase,
  deltaInputs,
  forwardCase,
  forwardInputs,
  ivCallPrice,
  ivCase,
  ivInputs,
  ivMarketVol,
  priceCase,
  priceInputs,
  type DeltaInputs,
  type ForwardInputs,
  type IvInputs,
  type PriceInputs,
  type PriceLevel,
  type SmileInputs,
  deltaAsk,
} from "./cases.ts";
import {
  priceStart,
  forwardStart,
  deltaStart,
  ivStart,
  type IvStart,
} from "./case-starts.ts";
import { smileLesson, smileLessonStart, type SmileAsk, type SmileShape } from "./smile-lesson.ts";

export type PriceHoldKey = "spot" | "days" | "rate" | "div" | "vol" | "strike";
export type PriceTargetKind = "call" | "put" | "breakeven";

export type PriceLive = {
  level: PriceLevel;
  input: PriceInputs;
  target: number;
  low: number;
  high: number;
  locks: { spot?: number; ratePct?: number; divPct?: number; days?: number; atmPct?: number };
  extraHoldKeys: PriceHoldKey[];
  pinStrikePct: number;
  targetKind: PriceTargetKind;
  constraint: ConstraintPick;
};

function priceValue(input: PriceInputs, strikePct: number, kind: PriceTargetKind): number {
  const time = input.days / 365;
  const rate = input.ratePct / 100;
  const div = input.divPct / 100;
  const forward = forwardPrice(input.spot, rate, div, time);
  const strike = forward * (strikePct / 100);
  const quote = quoteAt(forward, strike, time, rate, div, input.atmPct / 100);
  if (kind === "put") return quote.put;
  if (kind === "breakeven") return strike + quote.call;
  return quote.call;
}

export function priceLiveCase(caseId: number): PriceLive {
  const raw = priceInputs(caseId);
  const constraint = priceCaseConstraint(caseId, raw);
  const input = { ...raw };
  const extraHoldKeys: PriceHoldKey[] = [];
  let pinStrikePct = 100;
  let targetKind: PriceTargetKind = "call";

  if (hasKind(constraint, "futures")) {
    input.divPct = input.ratePct;
    extraHoldKeys.push("div");
  }
  if (hasKind(constraint, "earnings")) {
    input.days = 7;
    extraHoldKeys.push("days");
    if (input.level >= 2) {
      input.atmPct = Math.max(input.atmPct, 40);
      extraHoldKeys.push("vol");
    } else if (input.atmPct < 30) {
      input.atmPct = 35;
    }
  }
  if (hasKind(constraint, "rate-shock")) {
    input.ratePct = input.ratePct >= 4 ? 7 : 0.25;
    extraHoldKeys.push("rate");
    if (hasKind(constraint, "futures")) input.divPct = input.ratePct;
  }
  if (hasKind(constraint, "parity")) {
    pinStrikePct = 90;
    targetKind = "put";
    extraHoldKeys.push("strike");
  }
  if (hasKind(constraint, "breakeven")) {
    targetKind = "breakeven";
    extraHoldKeys.push("strike");
  }
  if (hasKind(constraint, "atm-call") || hasKind(constraint, "premium-budget")) {
    if (!hasKind(constraint, "parity")) pinStrikePct = 100;
    extraHoldKeys.push("strike");
  }

  const target =
    hasKind(constraint, "atm-call") && targetKind === "call" && pinStrikePct === 100
      ? atmCall(input.spot, input.ratePct, input.divPct, input.days, input.atmPct)
      : priceValue(input, pinStrikePct, targetKind);
  const { share, floor } = PRICE_TOLERANCE[input.level];
  const tol = Math.max(Math.abs(target) * share, floor);

  const locks: PriceLive["locks"] = {};
  const levelHolds: PriceHoldKey[] =
    input.level === 1
      ? ["spot", "days", "rate", "div"]
      : input.level === 2
        ? ["days", "rate", "div"]
        : input.level === 3
          ? ["rate", "div"]
          : input.level === 4
            ? ["div"]
            : [];
  for (const key of [...levelHolds, ...extraHoldKeys]) {
    if (key === "spot") locks.spot = input.spot;
    if (key === "days") locks.days = input.days;
    if (key === "rate") locks.ratePct = input.ratePct;
    if (key === "div") locks.divPct = input.divPct;
    if (key === "vol") locks.atmPct = input.atmPct;
  }

  return {
    level: input.level,
    input,
    target,
    low: target - tol,
    high: target + tol,
    locks,
    extraHoldKeys: [...new Set(extraHoldKeys)],
    pinStrikePct,
    targetKind,
    constraint,
  };
}

export function priceLiveStart(caseId: number): PriceInputs {
  const live = priceLiveCase(caseId);
  const start = { ...priceStart(caseId) };
  if (live.locks.spot != null) start.spot = live.locks.spot;
  if (live.locks.days != null) start.days = live.locks.days;
  if (live.locks.ratePct != null) start.ratePct = live.locks.ratePct;
  if (live.locks.divPct != null) start.divPct = live.locks.divPct;
  if (live.locks.atmPct != null) start.atmPct = live.locks.atmPct;
  const inside = (i: PriceInputs) => {
    const v = priceValue(i, live.pinStrikePct, live.targetKind);
    return v >= live.low && v <= live.high;
  };
  if (!inside(start)) return start;
  const freeVol = !live.extraHoldKeys.includes("vol") && PRICE_CASE[live.level].vol;
  const freeSpot = !live.locks.spot && PRICE_CASE[live.level].spot;
  const freeDays = !live.locks.days && PRICE_CASE[live.level].days;
  const candidates: PriceInputs[] = [];
  if (freeVol) {
    const range = PRICE_CASE[live.level].vol!;
    candidates.push({ ...start, atmPct: range.min }, { ...start, atmPct: range.max });
  }
  if (freeSpot) {
    const range = PRICE_CASE[live.level].spot!;
    candidates.push({ ...start, spot: range.min }, { ...start, spot: range.max });
  }
  if (freeDays) {
    const range = PRICE_CASE[live.level].days!;
    candidates.push({ ...start, days: range.min }, { ...start, days: range.max });
  }
  for (const c of candidates) {
    if (!inside(c)) return c;
  }
  return start;
}

export type ForwardLive = {
  level: PriceLevel;
  input: ForwardInputs;
  target: number;
  low: number;
  high: number;
  locks: { spot: number; ratePct?: number; divPct?: number; days?: number };
  extraHoldKeys: ("spot" | "days" | "rate" | "div")[];
  freeDiv: boolean;
  constraint: ConstraintPick;
};

export function forwardLiveCase(caseId: number): ForwardLive {
  const raw = forwardInputs(caseId);
  const constraint = caseConstraint("forward", caseId);
  const extraHoldKeys: ForwardLive["extraHoldKeys"] = [];
  let freeDiv = false;
  const input = { ...raw };
  if (hasKind(constraint, "futures")) {
    // Target is F = S. The user sets the yield equal to the (held) rate, so
    // that rate must sit on the dividend slider the page actually gives.
    extraHoldKeys.push("rate", "days");
    freeDiv = true;
    const target = input.spot;
    const tol = FORWARD_TOLERANCE[input.level];
    const divRange = forwardDivTravel(input.level);
    const step = Math.min(FORWARD_STEPS[input.level].rate, FORWARD_STEPS[input.level].div);
    input.ratePct = snapToGrid(input.ratePct, divRange, step);
    // Short tenors can leave F inside the band for every q in range, so lock
    // days long enough that a start at a dividend extreme sits outside.
    const maxCarry =
      Math.max(Math.abs(input.ratePct - divRange.min), Math.abs(input.ratePct - divRange.max)) /
      100;
    const minDays = Math.ceil((tol * 365 * 1.2) / (input.spot * Math.max(maxCarry, 1e-6)));
    const daysMax = (FORWARD_CASE[input.level].days ?? FORWARD_OPEN.days).max;
    if (input.days < minDays) input.days = Math.min(daysMax, minDays);
    const locks: ForwardLive["locks"] = {
      spot: input.spot,
      ratePct: input.ratePct,
      days: input.days,
    };
    return {
      level: input.level,
      input,
      target,
      low: target - tol,
      high: target + tol,
      locks,
      extraHoldKeys,
      freeDiv,
      constraint,
    };
  }
  if (hasKind(constraint, "rate-shock")) {
    extraHoldKeys.push("days", "div");
    const quiz = forwardCase(caseId);
    const locks: ForwardLive["locks"] = {
      spot: input.spot,
      divPct: input.divPct,
      days: input.days,
    };
    return {
      level: input.level,
      input,
      target: quiz.target,
      low: quiz.low,
      high: quiz.high,
      locks,
      extraHoldKeys,
      freeDiv,
      constraint,
    };
  }
  const quiz = forwardCase(caseId);
  const base: ForwardLive = {
    level: input.level,
    input,
    target: quiz.target,
    low: quiz.low,
    high: quiz.high,
    locks: quiz.locks,
    extraHoldKeys,
    freeDiv,
    constraint,
  };
  if (!FORWARD_MULTI_LEVER_LEVELS.includes(input.level)) return base;
  return forwardMultiLeverCase(caseId, base);
}

const multiCache = new Map<number, ForwardInputs>();

function liveWithInput(live: ForwardLive, input: ForwardInputs): ForwardLive {
  const target = forwardAt(input);
  const tol = FORWARD_TOLERANCE[live.level];
  return { ...live, input, target, low: target - tol, high: target + tol };
}

/**
 * L4/L5: the target must be one no single lever can reach from some start. A target at or near spot
 * (r ≈ q) can always be hit by one lever (set r = q), so such a case re-draws its dividend (then rate) on the
 * slider grid, in a seeded order, until a two-lever start exists. Deterministic per case number.
 */
function forwardMultiLeverCase(caseId: number, live: ForwardLive): ForwardLive {
  const cached = multiCache.get(caseId);
  if (cached) return liveWithInput(live, cached);
  let pick = live.input;
  if (!findMultiStart(caseId, live, live.input)) {
    const free = forwardFreeLevers(live);
    const rand = seeded(caseId * 1000 + 911);
    const alts: ForwardInputs[] = [];
    for (const lever of free.filter((l) => l.key !== "days")) {
      for (const v of gridPoints(lever.range, lever.step, 17)) alts.push(withKnob(live.input, lever.key, v));
    }
    const order = alts.map((c) => ({ c, k: rand() })).sort((x, y) => x.k - y.k);
    for (const { c } of order) {
      if (findMultiStart(caseId, liveWithInput(live, c), c)) {
        pick = c;
        break;
      }
    }
  }
  multiCache.set(caseId, pick);
  return liveWithInput(live, pick);
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type ForwardKnob = "days" | "rate" | "div";

/** Free Forward levers of a live case, with the case travel and slider step the page uses. */
export function forwardFreeLevers(live: ForwardLive): { key: ForwardKnob; range: Range; step: number }[] {
  const steps = FORWARD_STEPS[live.level];
  const out: { key: ForwardKnob; range: Range; step: number }[] = [];
  for (const key of ["days", "rate", "div"] as const) {
    const freeDiv = live.freeDiv && key === "div";
    if (!freeDiv && (live.extraHoldKeys.includes(key) || !FORWARD_CASE[live.level][key])) continue;
    out.push({ key, range: FORWARD_CASE[live.level][key] ?? FORWARD_OPEN[key], step: steps[key] });
  }
  return out;
}

function forwardAt(s: ForwardInputs): number {
  return forwardPrice(s.spot, s.ratePct / 100, s.divPct / 100, s.days / 365);
}

function withKnob(s: ForwardInputs, key: ForwardKnob, v: number): ForwardInputs {
  return key === "days" ? { ...s, days: v } : key === "rate" ? { ...s, ratePct: v } : { ...s, divPct: v };
}

/**
 * The free levers that land the band on their own (one slider, the others left where they are).
 * F is monotone in each lever, so a lever can land the band alone iff the band overlaps the span between
 * its two travel ends; the fine steps (0.01% rate/dividend, 1 day) are narrower than every L4/L5 band.
 */
export function forwardSingleLeverWins(caseId: number, start: ForwardInputs, live = forwardLiveCase(caseId)): ForwardKnob[] {
  const wins: ForwardKnob[] = [];
  for (const lever of forwardFreeLevers(live)) {
    const a = forwardAt(withKnob(start, lever.key, lever.range.min));
    const b = forwardAt(withKnob(start, lever.key, lever.range.max));
    if (Math.max(a, b) >= live.low && Math.min(a, b) <= live.high) wins.push(lever.key);
  }
  return wins;
}

/** L4 and L5 cases with two or more free levers start where no single lever can land the band. */
export const FORWARD_MULTI_LEVER_LEVELS: readonly PriceLevel[] = [4, 5];

function gridPoints(range: Range, step: number, count: number): number[] {
  const n = Math.round((range.max - range.min) / step);
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(Number((range.min + Math.round((i * n) / (count - 1)) * step).toFixed(4)));
  return out;
}

/** A start outside the band where no single free lever can land it, or null. Seeded order over a coarse slider grid. */
function findMultiStart(caseId: number, live: ForwardLive, first: ForwardInputs): ForwardInputs | null {
  const free = forwardFreeLevers(live);
  const ok = (s: ForwardInputs) => {
    const f = forwardAt(s);
    return (f < live.low || f > live.high) && forwardSingleLeverWins(caseId, s, live).length === 0;
  };
  if (ok(first)) return first;
  let cands: ForwardInputs[] = [first];
  for (const lever of free) {
    const next: ForwardInputs[] = [];
    for (const c of cands) for (const v of gridPoints(lever.range, lever.step, 17)) next.push(withKnob(c, lever.key, v));
    cands = next;
  }
  const rand = seeded(caseId * 1000 + 909);
  const order = cands.map((c) => ({ c, k: rand() })).sort((x, y) => x.k - y.k);
  for (const { c } of order) if (ok(c)) return c;
  return null;
}

export function forwardLiveStart(caseId: number): ForwardInputs {
  const start = forwardLiveStartBase(caseId);
  const live = forwardLiveCase(caseId);
  const free = forwardFreeLevers(live);
  if (!FORWARD_MULTI_LEVER_LEVELS.includes(live.level) || free.length < 2) return start;
  return findMultiStart(caseId, live, start) ?? start;
}

function forwardLiveStartBase(caseId: number): ForwardInputs {
  const live = forwardLiveCase(caseId);
  const start = { ...forwardStart(caseId) };
  if (live.locks.ratePct != null) start.ratePct = live.locks.ratePct;
  if (live.locks.days != null) start.days = live.locks.days;
  if (live.locks.divPct != null) start.divPct = live.locks.divPct;
  start.spot = live.locks.spot;
  if (live.freeDiv) {
    // Start at a dividend extreme on the travel the slider actually has.
    const { min: lo, max: hi } = forwardDivTravel(live.level);
    const fAt = (q: number) =>
      start.spot * Math.exp(((start.ratePct - q) / 100) * (start.days / 365));
    start.divPct = Math.abs(fAt(lo) - start.spot) >= Math.abs(fAt(hi) - start.spot) ? lo : hi;
  }
  return start;
}

export type DeltaLive = {
  level: PriceLevel;
  /** The delta this case asks for. */
  ask: DeltaTarget;
  input: DeltaInputs;
  target: number;
  low: number;
  high: number;
  locks: { days?: number; atmPct?: number; slope?: number };
  extraHoldKeys: ("days" | "vol" | "slope")[];
  ratePct: number;
  divPct: number;
  constraint: ConstraintPick;
};

function deltaMoneyness(
  ask: DeltaTarget,
  days: number,
  atmPct: number,
  slope: number,
  ratePct: number,
  divPct: number,
): number {
  return deltaTargetRatio(ask, days, atmPct, slope, ratePct, divPct);
}

export function deltaLiveCase(caseId: number): DeltaLive {
  const raw = deltaInputs(caseId);
  const constraint = caseConstraint("delta", caseId);
  const input = { ...raw };
  const extraHoldKeys: DeltaLive["extraHoldKeys"] = [];
  let ratePct = 4;
  let divPct = 1.5;
  if (hasKind(constraint, "futures")) {
    divPct = ratePct;
  }
  if (hasKind(constraint, "earnings")) {
    // Earnings hold time at 7 days. From L3 the tape is priced for a jump, so the case's vol is at least
    // 40% (capped at the level's travel), but vol stays a free lever: at 7 days the slope alone barely
    // moves a delta strike, so holding vol too used to leave cases that started inside their band.
    input.days = 7;
    extraHoldKeys.push("days");
    if (input.level >= 3) {
      const volMax = DELTA_CASE[input.level].vol?.max ?? 40;
      input.atmPct = Math.min(volMax, Math.max(input.atmPct, 40));
    }
  }
  const ask = deltaAsk(caseId);
  const target = deltaMoneyness(ask, input.days, input.atmPct, input.slope, ratePct, divPct);
  const quiz = deltaCase(caseId);
  const locks: DeltaLive["locks"] = { ...quiz.locks };
  if (extraHoldKeys.includes("days")) locks.days = input.days;
  if (extraHoldKeys.includes("vol")) locks.atmPct = input.atmPct;
  // The band never covers everything the free levers can reach: when a pin (earnings: 7 days, and from
  // L3 vol held) leaves little room, the half-width shrinks to 40% of the larger reach on either side of
  // the target, so some free-lever corner always starts outside while the target stays reachable.
  const reach = deltaReach(ask, input.level, locks, input, ratePct, divPct);
  const room = Math.max(target - reach.min, reach.max - target);
  const tol = Math.min(DELTA_TOLERANCE[input.level], 0.4 * room);
  const line = hasKind(constraint, "fixed-delta")
    ? constraint.line.replace(DELTA_FIXED_GENERIC, deltaFixedLine(ask))
    : constraint.line;
  return {
    level: input.level,
    ask,
    input,
    target,
    low: target - tol,
    high: target + tol,
    locks,
    extraHoldKeys,
    ratePct,
    divPct,
    constraint: { ...constraint, line },
  };
}

type DeltaKnob = "days" | "vol" | "slope";

/** Free Delta levers (case travel) given the level and the case's locks. */
function deltaFreeRanges(level: PriceLevel, locks: DeltaLive["locks"]): [DeltaKnob, Range][] {
  const out: [DeltaKnob, Range][] = [];
  const locked = { days: locks.days != null, vol: locks.atmPct != null, slope: locks.slope != null };
  for (const key of ["days", "vol", "slope"] as const) {
    if (DELTA_CASE[level][key] && !locked[key]) out.push([key, deltaRange(level, key, true)]);
  }
  return out;
}

/** Every corner of the free levers' travel (held levers at their case value). */
function deltaCorners(level: PriceLevel, locks: DeltaLive["locks"], base: DeltaInputs): DeltaInputs[] {
  const free = deltaFreeRanges(level, locks);
  const out: DeltaInputs[] = [];
  for (let m = 0; m < 1 << free.length; m++) {
    const c = { ...base };
    if (locks.days != null) c.days = locks.days;
    if (locks.atmPct != null) c.atmPct = locks.atmPct;
    if (locks.slope != null) c.slope = locks.slope;
    free.forEach(([key, range], i) => {
      const v = (m >> i) & 1 ? range.max : range.min;
      if (key === "days") c.days = v;
      else if (key === "vol") c.atmPct = v;
      else c.slope = v;
    });
    out.push(c);
  }
  return out;
}

/** Lowest and highest K/F the free levers can reach (the asked strike is monotone in each lever). */
function deltaReach(
  ask: DeltaTarget,
  level: PriceLevel,
  locks: DeltaLive["locks"],
  base: DeltaInputs,
  ratePct: number,
  divPct: number,
): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const c of deltaCorners(level, locks, base)) {
    const v = deltaMoneyness(ask, c.days, c.atmPct, c.slope, ratePct, divPct);
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  return { min, max };
}

export function deltaLiveStart(caseId: number): DeltaInputs {
  const live = deltaLiveCase(caseId);
  const start = { ...deltaStart(caseId) };
  if (live.locks.days != null) start.days = live.locks.days;
  if (live.locks.atmPct != null) start.atmPct = live.locks.atmPct;
  if (live.locks.slope != null) start.slope = live.locks.slope;
  const v = deltaMoneyness(live.ask, start.days, start.atmPct, start.slope, live.ratePct, live.divPct);
  if (v < live.low || v > live.high) return start;
  if (live.locks.atmPct == null) {
    const bumped = { ...start, atmPct: Math.min(80, start.atmPct + 8) };
    const w = deltaMoneyness(live.ask, bumped.days, bumped.atmPct, bumped.slope, live.ratePct, live.divPct);
    if (w < live.low || w > live.high) return bumped;
  }
  if (live.locks.slope == null) {
    const bumped = { ...start, slope: Math.max(-1.1, start.slope - 0.2) };
    const w = deltaMoneyness(live.ask, bumped.days, bumped.atmPct, bumped.slope, live.ratePct, live.divPct);
    if (w < live.low || w > live.high) return bumped;
  }
  // Still inside (a pinned case): start from the free-lever corner farthest from the band.
  let best = start;
  let bestGap = 0;
  for (const c of deltaCorners(live.level, live.locks, start)) {
    const w = deltaMoneyness(live.ask, c.days, c.atmPct, c.slope, live.ratePct, live.divPct);
    const gap = w < live.low ? live.low - w : w > live.high ? w - live.high : 0;
    if (gap > bestGap) {
      bestGap = gap;
      best = c;
    }
  }
  return best;
}

export type IvLive = {
  level: PriceLevel;
  input: IvInputs;
  quiz: ReturnType<typeof ivCase>;
  constraint: ConstraintPick;
};

const IV_VOL_STEP = 0.5;

function ivReachableMarket(
  input: IvInputs,
  strikePct: number,
  trueVol: number,
  tol: number,
): number {
  const range = IV_CASE[input.level].vol ?? IV_OPEN.vol;
  const priceAt = (vol: number) =>
    ivCallPrice(input.spot, input.ratePct, input.divPct, input.days, strikePct, vol);
  const raw = priceAt(trueVol);
  const low = raw - tol;
  const high = raw + tol;
  for (let vol = range.min; vol <= range.max + 1e-9; vol = Number((vol + IV_VOL_STEP).toFixed(4))) {
    const px = priceAt(vol);
    if (px >= low && px <= high) return raw;
  }
  return priceAt(snapToGrid(trueVol, range, IV_VOL_STEP));
}

export function ivLiveCase(caseId: number): IvLive {
  const raw = ivInputs(caseId);
  const constraint = caseConstraint("iv", caseId);
  const input = { ...raw, strikes: [...raw.strikes] };
  if (hasKind(constraint, "futures")) {
    input.divPct = input.ratePct;
  }
  if (hasKind(constraint, "earnings")) {
    input.days = 7;
  }
  if (hasKind(constraint, "rate-shock")) {
    input.ratePct = input.ratePct >= 4 ? 7 : 0.25;
    if (hasKind(constraint, "futures")) input.divPct = input.ratePct;
  }
  if (hasKind(constraint, "fixed-delta") && input.level >= 3) {
    const time = input.days / 365;
    const forward = forwardPrice(input.spot, input.ratePct / 100, input.divPct / 100, time);
    const marks = deltaStrikes(
      forward,
      time,
      input.atmPct / 100,
      input.slope,
      input.convexity,
      0.25,
    );
    const pct = Number(((marks.callStrike / forward) * 100).toFixed(1));
    input.strikes = [pct];
  } else if (hasKind(constraint, "atm-call")) {
    input.strikes = [100];
  }
  // Rebuild the quiz from the live input the same way ivCase does.
  // If the smile vol at the quoted strike sits off the vol slider, re-price
  // the market from the nearest in-range 0.5-grid vol so the case stays winnable.
  const time = input.days / 365;
  const forward = forwardPrice(input.spot, input.ratePct / 100, input.divPct / 100, time);
  const tol = IV_TOLERANCE[input.level];
  const rows = input.strikes.map((strikePct) => {
    const trueVol = ivMarketVol(input, strikePct);
    const market = ivReachableMarket(input, strikePct, trueVol, tol);
    return {
      strikePct,
      strike: forward * (strikePct / 100),
      market,
      low: market - tol,
      high: market + tol,
    };
  });
  return {
    level: input.level,
    input,
    quiz: { level: input.level, forward, days: input.days, rows },
    constraint,
  };
}

export function ivLiveStart(caseId: number): IvStart {
  return ivStart(caseId);
}

export type SmileLive = {
  level: PriceLevel;
  /** The hidden setting the bands are drawn around (slider grid). */
  input: SmileInputs;
  /** Story behind the shape: flat, crash fear, drought scare, earnings event, balanced wings. */
  shape: SmileShape;
  /** Knobs this case frees, with their slider travel. Anything missing is held at quiz.locks. */
  free: Partial<Record<"vol" | "slope" | "convexity" | "days", Range>>;
  quiz: {
    level: PriceLevel;
    rows: SmileAsk[];
    atm: SmileBand;
    putVol: SmileBand;
    putOver: SmileBand;
    rr: SmileBand;
    bf: SmileBand;
    locks: { atmPct?: number; slope?: number; convexity?: number; days: number };
  };
  /** Levers the raw generator frees at this level but the lesson holds. */
  extraHoldKeys: ("vol" | "slope" | "convexity" | "days")[];
  constraint: ConstraintPick;
};

type SmileBand = { target: number; low: number; high: number };

/**
 * Smile as the page plays it: the one-knob-at-a-time lesson in `smile-lesson.ts`. The raw
 * `smileInputs` / `smileCase` generators stay unchanged (case files and the schema use them).
 */
export function smileLiveCase(caseId: number): SmileLive {
  const constraint = caseConstraint("smile", caseId);
  const lesson = smileLesson(caseId, { earnings: hasKind(constraint, "earnings") });
  const level = lesson.level as PriceLevel;
  const raw = SMILE_CASE[level];
  const extraHoldKeys = (["vol", "slope", "convexity", "days"] as const).filter(
    (key) => raw[key] && !lesson.free[key],
  );
  return {
    level,
    input: { level, ...lesson.answer },
    shape: lesson.shape,
    free: lesson.free,
    quiz: {
      level,
      rows: lesson.rows,
      atm: lesson.bands.atm,
      putVol: lesson.bands.putVol,
      putOver: lesson.bands.putOver,
      rr: lesson.bands.rr,
      bf: lesson.bands.bf,
      locks: lesson.locks,
    },
    extraHoldKeys,
    constraint,
  };
}

export function smileLiveStart(caseId: number): SmileInputs {
  const live = smileLiveCase(caseId);
  const lesson = smileLesson(caseId, { earnings: hasKind(live.constraint, "earnings") });
  return { level: live.level, ...smileLessonStart(caseId, lesson) };
}

export function constraintLine(page: ConstraintPage, caseId: number): string {
  if (page === "price") return priceLiveCase(caseId).constraint.line;
  if (page === "forward") return forwardLiveCase(caseId).constraint.line;
  if (page === "delta") return deltaLiveCase(caseId).constraint.line;
  if (page === "iv") return ivLiveCase(caseId).constraint.line;
  return smileLiveCase(caseId).constraint.line;
}

export function priceLiveValue(
  input: { spot: number; ratePct: number; divPct: number; days: number; atmPct: number },
  strikePct: number,
  kind: PriceTargetKind,
): number {
  return priceValue(input as PriceInputs, strikePct, kind);
}
