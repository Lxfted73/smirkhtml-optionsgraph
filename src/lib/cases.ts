import { deltaStrikes, forwardPrice, quoteAt, smileVol } from "./black76.ts";
import { DELTA_TRAVEL, NORMAL, TAIL_SIGMA, FORWARD_CASE, FORWARD_HELD, FORWARD_TOLERANCE, PRICE_CASE, PRICE_HELD, SMILE_TRAVEL, type PriceLeverKey, type Range } from "./case-ranges.ts";

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function between(rand: () => number, low: number, high: number): number {
  return low + rand() * (high - low);
}

export function rollCase(): number {
  return 1000 + Math.floor(Math.random() * 9000);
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

export type ForwardInputs = { level: PriceLevel; spot: number; ratePct: number; divPct: number; days: number };

/** Same id scheme as Price: 10k–50k ids are levels 1–5. Older four-digit ids read as level 1. */
export function forwardLevel(caseId: number): PriceLevel {
  return priceLevel(caseId);
}

export function rollForwardCase(level: PriceLevel): number {
  return level * 10000 + Math.floor(Math.random() * 10000);
}

function gridPick(rand: () => number, range: Range, step: number, normal?: Normal, minSigma = 0): number {
  const v = normal ? onGridTail(rand, range, step, normal, minSigma) : onGrid(rand, range.min, range.max, step);
  return Number(v.toFixed(2));
}

/** What the Forward generator draws. Spot is never drawn. Only levers free at this level are. */
export function forwardInputs(caseId: number): ForwardInputs {
  const level = forwardLevel(caseId);
  const rand = rng(caseId * 1000 + 1);
  const free = FORWARD_CASE[level];
  const days = gridPick(rand, free.days!, 1);
  const sigma = TAIL_SIGMA[level];
  const ratePct = free.rate ? gridPick(rand, free.rate, 0.1, NORMAL.rate, sigma) : FORWARD_HELD.ratePct;
  const divPct = free.div ? gridPick(rand, free.div, 0.1, NORMAL.div, sigma) : FORWARD_HELD.divPct;
  return { level, spot: FORWARD_HELD.spot, ratePct, divPct, days };
}

export function forwardCase(caseId: number): ForwardQuiz {
  const input = forwardInputs(caseId);
  const level = input.level;
  const target = forwardPrice(input.spot, input.ratePct / 100, input.divPct / 100, input.days / 365);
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

export function priceLevel(caseId: number): PriceLevel {
  const band = Math.floor(caseId / 10000);
  if (band <= 1) return 1;
  if (band === 2) return 2;
  if (band === 3) return 3;
  if (band === 4) return 4;
  return 5;
}

export function rollPriceCase(level: PriceLevel): number {
  return level * 10000 + Math.floor(Math.random() * 10000);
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
function onGridTail(rand: () => number, range: Range, step: number, normal: Normal, minSigma: number): number {
  const steps = Math.round((range.max - range.min) / step);
  if (minSigma <= 0) return range.min + Math.floor(rand() * (steps + 1)) * step;
  const eligible: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const v = Number((range.min + i * step).toFixed(6));
    if (Math.abs(v - normal.mean) / normal.sd >= minSigma - 1e-9) eligible.push(v);
  }
  if (eligible.length === 0) throw new Error(`No value in ${range.min}-${range.max} is ${minSigma} sd from normal`);
  return eligible[Math.floor(rand() * eligible.length)];
}

/** Distance from normal in standard deviations. */
export function sigmaFrom(value: number, normal: Normal): number {
  return Math.abs(value - normal.mean) / normal.sd;
}

function atmCall(spot: number, ratePct: number, divPct: number, days: number, atmPct: number): number {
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
    return { level, spot: held.spot, ratePct: held.ratePct, divPct: held.divPct, days: held.days, atmPct };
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

const PRICE_TOLERANCE: Record<PriceLevel, { share: number; floor: number }> = {
  1: { share: 0.1, floor: 0.35 },
  2: { share: 0.06, floor: 0.25 },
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

export function deltaCase(caseId: number): { target: number; low: number; high: number } {
  const rand = rng(caseId * 1000 + 3);
  const t = DELTA_TRAVEL;
  const days = Math.round(between(rand, t.days.case.min, t.days.case.max));
  const atm = between(rand, t.vol.case.min / 100, t.vol.case.max / 100);
  const slope = between(rand, t.slope.case.min, t.slope.case.max);
  const time = days / 365;
  const forward = forwardPrice(100, 0.04, 0.015, time);
  const strike = deltaStrikes(forward, time, atm, slope, 0.35, 0.25).putStrike;
  const target = strike / forward;
  return { target, low: target - 0.01, high: target + 0.01 };
}

const SMILE_DAYS = 30;

function smileReads(atm: number, slope: number, convexity: number): { atm: number; skew90: number; rr: number } {
  const time = SMILE_DAYS / 365;
  const forward = 100;
  const skew90 = smileVol(Math.log(0.9), atm, slope, convexity) - atm;
  const marks = deltaStrikes(forward, time, atm, slope, convexity, 0.25);
  const putVol = smileVol(Math.log(marks.putStrike / forward), atm, slope, convexity);
  const callVol = smileVol(Math.log(marks.callStrike / forward), atm, slope, convexity);
  return { atm, skew90, rr: putVol - callVol };
}

export function smileCase(caseId: number): {
  atm: { target: number; low: number; high: number };
  skew90: { target: number; low: number; high: number };
  rr: { target: number; low: number; high: number };
} {
  const rand = rng(caseId * 1000 + 4);
  const t = SMILE_TRAVEL;
  const atm = between(rand, t.vol.case.min / 100, t.vol.case.max / 100);
  const slope = between(rand, t.slope.case.min, t.slope.case.max);
  const convexity = between(rand, t.convexity.case.min, t.convexity.case.max);
  const reads = smileReads(atm, slope, convexity);
  const band = 0.005;
  const wrap = (target: number) => ({ target, low: target - band, high: target + band });
  return { atm: wrap(reads.atm), skew90: wrap(reads.skew90), rr: wrap(reads.rr) };
}

export function smileNow(atmPct: number, slope: number, convexity: number): { atm: number; skew90: number; rr: number } {
  return smileReads(atmPct / 100, slope, convexity);
}
