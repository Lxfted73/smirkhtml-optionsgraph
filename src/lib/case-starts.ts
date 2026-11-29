/**
 * Seeded starting lever positions for a case. A new case should not already be
 * inside the match band. Target generation uses offsets 1–4 (Forward, Price,
 * Delta, Smile). Starts use 101–104 so those targets do not change, and offset 5 stays free for a later page.
 */
import { deltaStrikes, forwardPrice } from "./black76.ts";
import {
  DELTA_CASE,
  DELTA_HELD,
  FORWARD_CASE,
  FORWARD_HELD,
  FORWARD_STEPS,
  IV_CASE,
  IV_HELD,
  PRICE_CASE,
  PRICE_HELD,
  SMILE_CASE,
  SMILE_HELD,
  type Range,
} from "./case-ranges.ts";
import {
  atmCall,
  deltaCase,
  forwardCase,
  ivCallPrice,
  ivCase,
  priceCase,
  smileCase,
  smileNow,
  type DeltaInputs,
  type ForwardInputs,
  type PriceInputs,
  type SmileInputs,
} from "./cases.ts";

/** Offsets added to caseNumber×1000. Distinct from the target offsets 1–4. */
export const START_OFFSET = { forward: 101, price: 102, delta: 103, smile: 104, iv: 105 } as const;

const START_TRIES = 32;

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

function ends(range: Range, step: number): [number, number] {
  const hi = Number((range.min + Math.round((range.max - range.min) / step) * step).toFixed(4));
  return [range.min, hi];
}

function product(dims: number[][]): number[][] {
  return dims.reduce<number[][]>((acc, dim) => {
    if (acc.length === 0) return dim.map((v) => [v]);
    const out: number[][] = [];
    for (const row of acc) for (const v of dim) out.push([...row, v]);
    return out;
  }, []);
}

function pickOutside<T>(draw: () => T, inside: (t: T) => boolean, corners: T[]): T {
  for (let i = 0; i < START_TRIES; i++) {
    const t = draw();
    if (!inside(t)) return t;
  }
  for (const t of corners) {
    if (!inside(t)) return t;
  }
  throw new Error("could not find a start outside the match band");
}

export function forwardStart(caseId: number): ForwardInputs {
  const quiz = forwardCase(caseId);
  const level = quiz.level;
  const free = FORWARD_CASE[level];
  const step = FORWARD_STEPS[level];
  const rand = rng(caseId * 1000 + START_OFFSET.forward);
  const draw = (): ForwardInputs => ({
    level,
    spot: FORWARD_HELD.spot,
    days: free.days ? onGrid(rand, free.days, step.days) : 30,
    ratePct: free.rate ? onGrid(rand, free.rate, step.rate) : FORWARD_HELD.ratePct,
    divPct: free.div ? onGrid(rand, free.div, step.div) : FORWARD_HELD.divPct,
  });
  const inside = (i: ForwardInputs) => {
    const f = forwardPrice(i.spot, i.ratePct / 100, i.divPct / 100, i.days / 365);
    return f >= quiz.low && f <= quiz.high;
  };
  const daysE = free.days ? ends(free.days, step.days) : [30];
  const rateE = free.rate ? ends(free.rate, step.rate) : [FORWARD_HELD.ratePct];
  const divE = free.div ? ends(free.div, step.div) : [FORWARD_HELD.divPct];
  const corners = product([daysE, rateE, divE]).map(([days, ratePct, divPct]) => ({
    level,
    spot: FORWARD_HELD.spot,
    days,
    ratePct,
    divPct,
  }));
  return pickOutside(draw, inside, corners);
}

const PRICE_STEPS = { spot: 1, days: 1, rate: 0.1, div: 0.1, vol: 0.5 } as const;

export function priceStart(caseId: number): PriceInputs {
  const quiz = priceCase(caseId);
  const level = quiz.level;
  const free = PRICE_CASE[level];
  const held = PRICE_HELD;
  const rand = rng(caseId * 1000 + START_OFFSET.price);
  const draw = (): PriceInputs => ({
    level,
    spot: free.spot ? onGrid(rand, free.spot, PRICE_STEPS.spot) : held.spot,
    days: free.days ? onGrid(rand, free.days, PRICE_STEPS.days) : held.days,
    ratePct: free.rate ? onGrid(rand, free.rate, PRICE_STEPS.rate) : held.ratePct,
    divPct: free.div ? onGrid(rand, free.div, PRICE_STEPS.div) : held.divPct,
    atmPct: free.vol ? onGrid(rand, free.vol, PRICE_STEPS.vol) : 22,
  });
  const inside = (i: PriceInputs) => {
    const p = atmCall(i.spot, i.ratePct, i.divPct, i.days, i.atmPct);
    return p >= quiz.low && p <= quiz.high;
  };
  const dims = [
    free.spot ? ends(free.spot, PRICE_STEPS.spot) : [held.spot],
    free.days ? ends(free.days, PRICE_STEPS.days) : [held.days],
    free.rate ? ends(free.rate, PRICE_STEPS.rate) : [held.ratePct],
    free.div ? ends(free.div, PRICE_STEPS.div) : [held.divPct],
    free.vol ? ends(free.vol, PRICE_STEPS.vol) : [22],
  ];
  const corners = product(dims).map(([spot, days, ratePct, divPct, atmPct]) => ({
    level,
    spot,
    days,
    ratePct,
    divPct,
    atmPct,
  }));
  return pickOutside(draw, inside, corners);
}

function deltaMoneyness(days: number, atmPct: number, slope: number): number {
  const time = days / 365;
  const forward = forwardPrice(100, 0.04, 0.015, time);
  const strike = deltaStrikes(forward, time, atmPct / 100, slope, 0.35, 0.25).putStrike;
  return strike / forward;
}

const DELTA_STEPS = { days: 1, vol: 0.5, slope: 0.01 } as const;

export function deltaStart(caseId: number): DeltaInputs {
  const quiz = deltaCase(caseId);
  const level = quiz.level;
  const free = DELTA_CASE[level];
  const rand = rng(caseId * 1000 + START_OFFSET.delta);
  const draw = (): DeltaInputs => ({
    level,
    days: free.days ? onGrid(rand, free.days, DELTA_STEPS.days) : DELTA_HELD.days,
    atmPct: free.vol ? onGrid(rand, free.vol, DELTA_STEPS.vol) : DELTA_HELD.atmPct,
    slope: free.slope ? onGrid(rand, free.slope, DELTA_STEPS.slope) : DELTA_HELD.slope,
  });
  const inside = (i: DeltaInputs) => {
    const v = deltaMoneyness(i.days, i.atmPct, i.slope);
    return v >= quiz.low && v <= quiz.high;
  };
  const dims = [
    free.days ? ends(free.days, DELTA_STEPS.days) : [DELTA_HELD.days],
    free.vol ? ends(free.vol, DELTA_STEPS.vol) : [DELTA_HELD.atmPct],
    free.slope ? ends(free.slope, DELTA_STEPS.slope) : [DELTA_HELD.slope],
  ];
  const corners = product(dims).map(([days, atmPct, slope]) => ({ level, days, atmPct, slope }));
  return pickOutside(draw, inside, corners);
}

const SMILE_STEPS = { vol: 0.5, slope: 0.01, convexity: 0.05, days: 1 } as const;

export function smileStart(caseId: number): SmileInputs {
  const quiz = smileCase(caseId);
  const level = quiz.level;
  const free = SMILE_CASE[level];
  const rand = rng(caseId * 1000 + START_OFFSET.smile);
  const draw = (): SmileInputs => ({
    level,
    atmPct: free.vol ? onGrid(rand, free.vol, SMILE_STEPS.vol) : SMILE_HELD.atmPct,
    slope: free.slope ? onGrid(rand, free.slope, SMILE_STEPS.slope) : SMILE_HELD.slope,
    convexity: free.convexity
      ? onGrid(rand, free.convexity, SMILE_STEPS.convexity)
      : SMILE_HELD.convexity,
    days: free.days ? onGrid(rand, free.days, SMILE_STEPS.days) : SMILE_HELD.days,
  });
  const inside = (i: SmileInputs) => {
    const now = smileNow(i.atmPct, i.slope, i.convexity, i.days);
    return quiz.rows.every((key) => now[key] >= quiz[key].low && now[key] <= quiz[key].high);
  };
  const dims = [
    free.vol ? ends(free.vol, SMILE_STEPS.vol) : [SMILE_HELD.atmPct],
    free.slope ? ends(free.slope, SMILE_STEPS.slope) : [SMILE_HELD.slope],
    free.convexity ? ends(free.convexity, SMILE_STEPS.convexity) : [SMILE_HELD.convexity],
    free.days ? ends(free.days, SMILE_STEPS.days) : [SMILE_HELD.days],
  ];
  const corners = product(dims).map(([atmPct, slope, convexity, days]) => ({
    level,
    atmPct,
    slope,
    convexity,
    days,
  }));
  return pickOutside(draw, inside, corners);
}

export type IvStart = { atmPct: number };

export function ivStart(caseId: number): IvStart {
  const quiz = ivCase(caseId);
  const level = quiz.level;
  const volRange = IV_CASE[level].vol!;
  const rand = rng(caseId * 1000 + START_OFFSET.iv);
  const draw = (): IvStart => ({ atmPct: onGrid(rand, volRange, 0.5) });
  const inside = (s: IvStart) =>
    quiz.rows.every((row) => {
      const price = ivCallPrice(
        IV_HELD.spot,
        IV_HELD.ratePct,
        IV_HELD.divPct,
        IV_HELD.days,
        row.strikePct,
        s.atmPct,
      );
      return price >= row.low && price <= row.high;
    });
  const corners = ends(volRange, 0.5).map((atmPct) => ({ atmPct }));
  return pickOutside(draw, inside, corners);
}
