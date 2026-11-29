import { deltaStrikes, forwardPrice, quoteAt, smileVol } from "./black76.ts";
import { levelOfCase, rollCaseNumber } from "./case-number.ts";
import { caseConstraint, hasKind } from "./case-constraints.ts";
import { DELTA_TARGET_WINDOW, deltaTarget, deltaTargetRatio, type DeltaTarget } from "./delta-target.ts";
import {
  DELTA_CASE,
  DELTA_HELD,
  DELTA_TOLERANCE,
  NORMAL,
  TAIL_SIGMA,
  FORWARD_CASE,
  FORWARD_HELD,
  FORWARD_STEPS,
  FORWARD_TOLERANCE,
  PRICE_CASE,
  PRICE_HELD,
  SMILE_CASE,
  SMILE_HELD,
  SMILE_ROWS,
  SMILE_TOLERANCE,
  IV_CASE,
  IV_DAYS,
  IV_HELD,
  IV_SMILE_L3,
  IV_STRIKES,
  IV_TOLERANCE,
  type PriceLeverKey,
  type Range,
} from "./case-ranges.ts";

/** A tail draw lands between minSigma and minSigma + TAIL_WIDTH standard deviations: 2 to 3 at level 4, 3 to 4 at level 5. */
const TAIL_WIDTH = 1;

/** Seeded generator shared by every page’s cases (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type PriceLevel = 1 | 2 | 3 | 4 | 5;

export type ForwardQuiz = {
  level: PriceLevel;
  target: number;
  low: number;
  high: number;
  /** Levers the case holds, at these values. Spot is always held. */
  locks: { spot: number; ratePct?: number; divPct?: number };
};

export type ForwardInputs = {
  level: PriceLevel;
  spot: number;
  ratePct: number;
  divPct: number;
  days: number;
};

/** Same id scheme as Price: 10k–50k ids are levels 1–5. Older four-digit ids read as level 1. */
export function forwardLevel(caseId: number): PriceLevel {
  return priceLevel(caseId);
}

export function rollForwardCase(level: PriceLevel): number {
  return rollCaseNumber(level);
}

function gridPick(
  rand: () => number,
  range: Range,
  step: number,
  normal?: Normal,
  minSigma = 0,
): number {
  const v = normal
    ? onGridTail(rand, range, step, normal, minSigma)
    : onGrid(rand, range.min, range.max, step);
  return Number(v.toFixed(2));
}

/** What the Forward generator draws. Spot is never drawn. Only levers free at this level are. */
export function forwardInputs(caseId: number): ForwardInputs {
  const level = forwardLevel(caseId);
  const rand = rng(caseId * 1000 + 1);
  const free = FORWARD_CASE[level];
  const step = FORWARD_STEPS[level];
  const days = gridPick(rand, free.days!, step.days);
  const sigma = TAIL_SIGMA[level];
  const ratePct = free.rate
    ? gridPick(rand, free.rate, step.rate, NORMAL.rate, sigma)
    : FORWARD_HELD.ratePct;
  const divPct = free.div
    ? gridPick(rand, free.div, step.div, NORMAL.div, sigma)
    : FORWARD_HELD.divPct;
  return { level, spot: FORWARD_HELD.spot, ratePct, divPct, days };
}

export function forwardCase(caseId: number): ForwardQuiz {
  const input = forwardInputs(caseId);
  const level = input.level;
  const target = forwardPrice(
    input.spot,
    input.ratePct / 100,
    input.divPct / 100,
    input.days / 365,
  );
  const tol = FORWARD_TOLERANCE[level];
  const locks: ForwardQuiz["locks"] = { spot: FORWARD_HELD.spot };
  if (!FORWARD_CASE[level].rate) locks.ratePct = FORWARD_HELD.ratePct;
  if (!FORWARD_CASE[level].div) locks.divPct = FORWARD_HELD.divPct;
  return { level, target, low: target - tol, high: target + tol, locks };
}

export type PriceQuiz = {
  level: PriceLevel;
  target: number;
  low: number;
  high: number;
  locks: { spot?: number; ratePct?: number; divPct?: number; days?: number };
};

/** The level a case number names. 10000-19999 is level 1 ... 50000-59999 is level 5 (see case-number.ts). */
export function priceLevel(caseId: number): PriceLevel {
  return levelOfCase(caseId);
}

export function rollPriceCase(level: PriceLevel): number {
  return rollCaseNumber(level);
}

export function rollSmileCase(level: PriceLevel): number {
  return rollCaseNumber(level);
}

export function rollDeltaCase(level: PriceLevel): number {
  return rollCaseNumber(level);
}

function onGrid(rand: () => number, min: number, max: number, step: number): number {
  const steps = Math.round((max - min) / step);
  return min + Math.floor(rand() * (steps + 1)) * step;
}

type Normal = { mean: number; sd: number };

/**
 * Like onGrid, but when minSigma > 0 only grid values at least that many standard deviations from
 * normal are eligible. It always spends exactly one random draw, so the easy levels are unchanged.
 */
function onGridTail(
  rand: () => number,
  range: Range,
  step: number,
  normal: Normal,
  minSigma: number,
): number {
  const steps = Math.round((range.max - range.min) / step);
  if (minSigma <= 0) return range.min + Math.floor(rand() * (steps + 1)) * step;
  const eligible: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const v = Number((range.min + i * step).toFixed(6));
    const z = Math.abs(v - normal.mean) / normal.sd;
    if (z >= minSigma - 1e-9 && z <= minSigma + TAIL_WIDTH + 1e-9) eligible.push(v);
  }
  if (eligible.length === 0)
    throw new Error(
      `No value in ${range.min}-${range.max} is ${minSigma} to ${minSigma + TAIL_WIDTH} sd from normal`,
    );
  return eligible[Math.floor(rand() * eligible.length)];
}

/** Distance from normal in standard deviations. */
export function sigmaFrom(value: number, normal: Normal): number {
  return Math.abs(value - normal.mean) / normal.sd;
}

export function atmCall(
  spot: number,
  ratePct: number,
  divPct: number,
  days: number,
  atmPct: number,
): number {
  const rate = ratePct / 100;
  const dividend = divPct / 100;
  const time = days / 365;
  const forward = forwardPrice(spot, rate, dividend, time);
  return quoteAt(forward, forward, time, rate, dividend, atmPct / 100).call;
}

export type PriceInputs = {
  level: PriceLevel;
  spot: number;
  ratePct: number;
  divPct: number;
  days: number;
  atmPct: number;
};

function free(level: PriceLevel, lever: PriceLeverKey): Range {
  const range = PRICE_CASE[level][lever];
  if (!range) throw new Error(`Price level ${level} holds ${lever}`);
  return range;
}

/** What the case generator draws. The slider ranges for a free lever are exactly these ranges. */
export function priceInputs(caseId: number): PriceInputs {
  const level = priceLevel(caseId);
  const rand = rng(caseId * 1000 + 2);
  const held = PRICE_HELD;
  if (level === 1) {
    const atmPct = onGrid(rand, free(1, "vol").min, free(1, "vol").max, 0.5);
    return {
      level,
      spot: held.spot,
      ratePct: held.ratePct,
      divPct: held.divPct,
      days: held.days,
      atmPct,
    };
  }
  if (level === 2) {
    const spot = onGrid(rand, free(2, "spot").min, free(2, "spot").max, 1);
    const atmPct = onGrid(rand, free(2, "vol").min, free(2, "vol").max, 0.5);
    return { level, spot, ratePct: held.ratePct, divPct: held.divPct, days: held.days, atmPct };
  }
  if (level === 3) {
    const spot = onGrid(rand, free(3, "spot").min, free(3, "spot").max, 1);
    const days = onGrid(rand, free(3, "days").min, free(3, "days").max, 1);
    const atmPct = onGrid(rand, free(3, "vol").min, free(3, "vol").max, 0.5);
    return { level, spot, ratePct: held.ratePct, divPct: held.divPct, days, atmPct };
  }
  if (level === 4) {
    const spot = onGrid(rand, free(4, "spot").min, free(4, "spot").max, 1);
    const days = onGrid(rand, free(4, "days").min, free(4, "days").max, 1);
    const ratePct = onGridTail(rand, free(4, "rate"), 0.1, NORMAL.rate, TAIL_SIGMA[4]);
    const atmPct = onGridTail(rand, free(4, "vol"), 0.5, NORMAL.vol, TAIL_SIGMA[4]);
    return { level, spot, ratePct, divPct: held.divPct, days, atmPct };
  }
  const spot = onGrid(rand, free(5, "spot").min, free(5, "spot").max, 1);
  const ratePct = onGridTail(rand, free(5, "rate"), 0.1, NORMAL.rate, TAIL_SIGMA[5]);
  const divPct = onGridTail(rand, free(5, "div"), 0.1, NORMAL.div, TAIL_SIGMA[5]);
  const days = onGrid(rand, free(5, "days").min, free(5, "days").max, 1);
  const atmPct = onGridTail(rand, free(5, "vol"), 0.5, NORMAL.vol, TAIL_SIGMA[5]);
  return { level, spot, ratePct, divPct, days, atmPct };
}

/**
 * Half-width of the Price band is max(share × target, floor), in dollars.
 * L1 and L2 were tightened (share −35% / −8%, floor −26% / −6%). L2 can only
 * tighten a little and still stay wider than L3 (share 0.05, floor 0.22).
 */
export const PRICE_TOLERANCE: Record<PriceLevel, { share: number; floor: number }> = {
  1: { share: 0.065, floor: 0.26 },
  2: { share: 0.055, floor: 0.235 },
  3: { share: 0.05, floor: 0.22 },
  4: { share: 0.045, floor: 0.2 },
  5: { share: 0.04, floor: 0.2 },
};

const PRICE_LOCKS: Record<PriceLevel, (i: PriceInputs) => PriceQuiz["locks"]> = {
  1: (i) => ({ spot: i.spot, ratePct: i.ratePct, divPct: i.divPct, days: i.days }),
  2: (i) => ({ ratePct: i.ratePct, divPct: i.divPct, days: i.days }),
  3: (i) => ({ ratePct: i.ratePct, divPct: i.divPct }),
  4: (i) => ({ divPct: i.divPct }),
  5: () => ({}),
};

export function priceCase(caseId: number): PriceQuiz {
  const input = priceInputs(caseId);
  const level = input.level;
  const target = atmCall(input.spot, input.ratePct, input.divPct, input.days, input.atmPct);
  const { share, floor } = PRICE_TOLERANCE[level];
  const tol = Math.max(Math.abs(target) * share, floor);
  return { level, target, low: target - tol, high: target + tol, locks: PRICE_LOCKS[level](input) };
}

export type DeltaInputs = { level: PriceLevel; days: number; atmPct: number; slope: number };

/** What the Delta generator draws. Only levers free at this level are drawn. The rest are held. */
export function deltaInputs(caseId: number): DeltaInputs {
  const level = levelOfCase(caseId);
  const rand = rng(caseId * 1000 + 3);
  const free = DELTA_CASE[level];
  const sigma = TAIL_SIGMA[level];
  const days = free.days ? gridPick(rand, free.days, 1) : DELTA_HELD.days;
  const atmPct = free.vol ? gridPick(rand, free.vol, 0.5, NORMAL.vol, sigma) : DELTA_HELD.atmPct;
  const slope = free.slope
    ? gridPick(rand, free.slope, 0.01, NORMAL.slope, sigma)
    : DELTA_HELD.slope;
  return { level, days, atmPct, slope };
}

export type DeltaQuiz = {
  level: PriceLevel;
  /** The delta this case asks for (side and magnitude). The answer is its strike, K/F. */
  ask: DeltaTarget;
  target: number;
  low: number;
  high: number;
  /** Levers the case holds, at these values. */
  locks: { days?: number; atmPct?: number; slope?: number };
};

/**
 * The delta a case asks for: drawn by level (`deltaTarget`), skipping any that would not make a
 * fair case for these levers. A pick must (1) keep its strike on the 70–130% chart and (2) let the
 * free levers move it out of the band, so a start can sit outside. Both are checked on the live
 * levers (earnings pins days to 7 and, from L3, vol to at least 40%; futures sets q = r), the same
 * way `deltaLiveCase` builds them.
 */
export function deltaAsk(caseId: number): DeltaTarget {
  const raw = deltaInputs(caseId);
  const level = raw.level;
  const constraint = caseConstraint("delta", caseId);
  const earnings = hasKind(constraint, "earnings");
  const divPct = hasKind(constraint, "futures") ? 4 : 1.5;
  const input = { ...raw };
  const held = { days: !DELTA_CASE[level].days, vol: !DELTA_CASE[level].vol, slope: !DELTA_CASE[level].slope };
  if (earnings) {
    input.days = 7;
    held.days = true;
    if (level >= 3) {
      // Mirrors deltaLiveCase: vol starts priced for a jump (≥ 40%, capped at the travel) and stays free.
      input.atmPct = Math.min(DELTA_CASE[level].vol?.max ?? 40, Math.max(input.atmPct, 40));
    }
  }
  const tol = DELTA_TOLERANCE[level];
  const free = DELTA_CASE[level];
  const corners = (key: "days" | "vol" | "slope", value: number) =>
    held[key] || !free[key] ? [value] : [free[key]!.min, free[key]!.max];
  const ratio = (t: DeltaTarget, days: number, vol: number, slope: number) =>
    deltaTargetRatio(t, days, vol, slope, 4, divPct);
  const onChart = (t: DeltaTarget) => {
    // Both the live (constrained) target and the quiz target on the raw inputs stay on the chart.
    const inWindow = (r: number) => r >= DELTA_TARGET_WINDOW.min && r <= DELTA_TARGET_WINDOW.max;
    return (
      inWindow(ratio(t, input.days, input.atmPct, input.slope)) &&
      inWindow(deltaTargetRatio(t, raw.days, raw.atmPct, raw.slope, 4, 1.5))
    );
  };
  const fits = (t: DeltaTarget) => {
    const target = ratio(t, input.days, input.atmPct, input.slope);
    if (!onChart(t)) return false;
    for (const d of corners("days", input.days))
      for (const v of corners("vol", input.atmPct))
        for (const a of corners("slope", input.slope)) {
          const r = ratio(t, d, v, a);
          if (r < target - tol * 1.5 || r > target + tol * 1.5) return true;
        }
    return false;
  };
  return deltaTarget(caseId, fits, onChart);
}

export function deltaCase(caseId: number): DeltaQuiz {
  const input = deltaInputs(caseId);
  const level = input.level;
  const ask = deltaAsk(caseId);
  const target = deltaTargetRatio(ask, input.days, input.atmPct, input.slope, 4, 1.5);
  const tol = DELTA_TOLERANCE[level];
  const free = DELTA_CASE[level];
  const locks: DeltaQuiz["locks"] = {};
  if (!free.days) locks.days = DELTA_HELD.days;
  if (!free.vol) locks.atmPct = DELTA_HELD.atmPct;
  if (!free.slope) locks.slope = DELTA_HELD.slope;
  return { level, ask, target, low: target - tol, high: target + tol, locks };
}

function smileReads(
  atm: number,
  slope: number,
  convexity: number,
  days: number,
): { atm: number; skew90: number; rr: number } {
  const time = days / 365;
  const forward = 100;
  const skew90 = smileVol(Math.log(0.9), atm, slope, convexity) - atm;
  const marks = deltaStrikes(forward, time, atm, slope, convexity, 0.25);
  const putVol = smileVol(Math.log(marks.putStrike / forward), atm, slope, convexity);
  const callVol = smileVol(Math.log(marks.callStrike / forward), atm, slope, convexity);
  return { atm, skew90, rr: putVol - callVol };
}

export type SmileInputs = {
  level: PriceLevel;
  atmPct: number;
  slope: number;
  convexity: number;
  days: number;
};

/** What the Smile generator draws. Only levers free at this level are drawn. The rest are held. */
export function smileInputs(caseId: number): SmileInputs {
  const level = levelOfCase(caseId);
  const rand = rng(caseId * 1000 + 4);
  const free = SMILE_CASE[level];
  const sigma = TAIL_SIGMA[level];
  const atmPct = free.vol ? gridPick(rand, free.vol, 0.5, NORMAL.vol, sigma) : SMILE_HELD.atmPct;
  const slope = free.slope
    ? gridPick(rand, free.slope, 0.01, NORMAL.slope, sigma)
    : SMILE_HELD.slope;
  const convexity = free.convexity
    ? gridPick(rand, free.convexity, 0.05, NORMAL.convexity, sigma)
    : SMILE_HELD.convexity;
  const days = free.days ? gridPick(rand, free.days, 1) : SMILE_HELD.days;
  return { level, atmPct, slope, convexity, days };
}

type Band = { target: number; low: number; high: number };

export type SmileQuiz = {
  level: PriceLevel;
  atm: Band;
  skew90: Band;
  rr: Band;
  /** The reads this level asks for. A read no free lever can move is not asked. */
  rows: ("atm" | "skew90" | "rr")[];
  /** Levers the case holds, at these values. */
  locks: { atmPct?: number; slope?: number; convexity?: number; days?: number };
};

export function smileCase(caseId: number): SmileQuiz {
  const input = smileInputs(caseId);
  const level = input.level;
  const reads = smileReads(input.atmPct / 100, input.slope, input.convexity, input.days);
  const band = SMILE_TOLERANCE[level];
  const wrap = (target: number): Band => ({ target, low: target - band, high: target + band });
  const free = SMILE_CASE[level];
  const locks: SmileQuiz["locks"] = {};
  if (!free.vol) locks.atmPct = SMILE_HELD.atmPct;
  if (!free.slope) locks.slope = SMILE_HELD.slope;
  if (!free.convexity) locks.convexity = SMILE_HELD.convexity;
  if (!free.days) locks.days = SMILE_HELD.days;
  return {
    level,
    atm: wrap(reads.atm),
    skew90: wrap(reads.skew90),
    rr: wrap(reads.rr),
    rows: SMILE_ROWS[level],
    locks,
  };
}

export function smileNow(
  atmPct: number,
  slope: number,
  convexity: number,
  days: number,
): { atm: number; skew90: number; rr: number } {
  return smileReads(atmPct / 100, slope, convexity, days);
}

export function rollIvCase(level: PriceLevel): number {
  return rollCaseNumber(level);
}

export type IvInputs = {
  level: PriceLevel;
  spot: number;
  ratePct: number;
  divPct: number;
  days: number;
  atmPct: number;
  slope: number;
  convexity: number;
  strikes: readonly number[];
};


/** One strike per case. L1–L2 are always ATM; L3–L5 pick from the level's pool with a forked seed. */
function pickIvStrike(caseId: number, level: PriceLevel): number {
  const pool = IV_STRIKES[level];
  if (pool.length === 1) return pool[0];
  const rand = rng(caseId * 1000 + 5 + 19);
  const i = Math.min(pool.length - 1, Math.floor(rand() * pool.length));
  return pool[i];
}

/** Hidden true smile used to print the market prices. Offset 5, so existing pages stay put. */
export function ivInputs(caseId: number): IvInputs {
  const level = levelOfCase(caseId);
  const rand = rng(caseId * 1000 + 5);
  const free = IV_CASE[level];
  const sigma = TAIL_SIGMA[level];
  const atmPct = free.vol ? gridPick(rand, free.vol, 0.5, NORMAL.vol, sigma) : 22;
  let slope: number = IV_HELD.slope;
  let convexity: number = IV_HELD.convexity;
  if (level === 3) {
    slope = gridPick(rand, IV_SMILE_L3.slope, 0.01);
    convexity = gridPick(rand, IV_SMILE_L3.convexity, 0.05);
  } else if (level >= 4) {
    slope = gridPick(rand, { min: -1, max: 0.1 }, 0.01, NORMAL.slope, sigma);
    convexity = gridPick(rand, { min: 0, max: 3 }, 0.05, NORMAL.convexity, sigma);
  }
  // Forked seed, so adding days does not scramble the hidden ATM vol or smile already drawn.
  const daysRange = IV_DAYS[level];
  const days = daysRange
    ? gridPick(rng(caseId * 1000 + 5 + 17), daysRange, 1)
    : IV_HELD.days;
  return {
    level,
    spot: IV_HELD.spot,
    ratePct: IV_HELD.ratePct,
    divPct: IV_HELD.divPct,
    days,
    atmPct,
    slope,
    convexity,
    strikes: [pickIvStrike(caseId, level)],
  };
}

export type IvRow = {
  strikePct: number;
  strike: number;
  market: number;
  low: number;
  high: number;
};

export type IvQuiz = {
  level: PriceLevel;
  forward: number;
  days: number;
  rows: IvRow[];
};

export function ivCallPrice(
  spot: number,
  ratePct: number,
  divPct: number,
  days: number,
  strikePct: number,
  volPct: number,
): number {
  const time = days / 365;
  const rate = ratePct / 100;
  const dividend = divPct / 100;
  const forward = forwardPrice(spot, rate, dividend, time);
  const strike = forward * (strikePct / 100);
  return quoteAt(forward, strike, time, rate, dividend, volPct / 100).call;
}

export function ivMarketVol(input: IvInputs, strikePct: number): number {
  const time = input.days / 365;
  const forward = forwardPrice(input.spot, input.ratePct / 100, input.divPct / 100, time);
  const strike = forward * (strikePct / 100);
  const k = Math.log(strike / forward);
  return smileVol(k, input.atmPct / 100, input.slope, input.convexity) * 100;
}

export function ivCase(caseId: number): IvQuiz {
  const input = ivInputs(caseId);
  const time = input.days / 365;
  const forward = forwardPrice(input.spot, input.ratePct / 100, input.divPct / 100, time);
  const tol = IV_TOLERANCE[input.level];
  const rows = input.strikes.map((strikePct) => {
    const trueVol = ivMarketVol(input, strikePct);
    const market = ivCallPrice(
      input.spot,
      input.ratePct,
      input.divPct,
      input.days,
      strikePct,
      trueVol,
    );
    return {
      strikePct,
      strike: forward * (strikePct / 100),
      market,
      low: market - tol,
      high: market + tol,
    };
  });
  return { level: input.level, forward, days: input.days, rows };
}

/** Compact held-fixed list for the IV page readout. L1–L2 also name the flat smile. */
export type HeldFixedItem = { label: string; value: string };

export function ivHeldFixed(
  level: PriceLevel,
  row: { strikePct: number; strike: number },
  forward: number,
  days: number = IV_HELD.days,
): HeldFixedItem[] {
  const items: HeldFixedItem[] = [
    { label: "S", value: String(IV_HELD.spot) },
    { label: "F", value: forward.toFixed(2) },
    {
      label: "K",
      value:
        Math.abs(row.strikePct - 100) < 1e-9
          ? `${row.strike.toFixed(2)} (= F)`
          : `${row.strike.toFixed(2)} (${row.strikePct}% of F)`,
    },
    { label: "T", value: `${days}d (${days}/365)` },
    { label: "r", value: `${IV_HELD.ratePct}%` },
    { label: "q", value: `${IV_HELD.divPct}%` },
  ];
  if (level <= 2) {
    items.push(
      { label: "α (slope)", value: String(IV_HELD.slope) },
      { label: "β (curvature)", value: String(IV_HELD.convexity) },
    );
  }
  return items;
}

/** The price window shown on the IV chart and in Type mode. Absent when the case is off. */
export function ivPriceBand(
  caseOn: boolean,
  row: { low: number; high: number },
): { low: number; high: number } | undefined {
  if (!caseOn) return undefined;
  return { low: row.low, high: row.high };
}
