import { deltaStrikes, forwardPrice, quoteAt, smileVol } from "@/lib/black76";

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

export function forwardCase(caseId: number): { target: number; low: number; high: number } {
  const rand = rng(caseId * 1000 + 1);
  const spot = between(rand, 40, 220);
  const rate = between(rand, 0, 0.08);
  const dividend = between(rand, 0, 0.04);
  const days = Math.round(between(rand, 7, 200));
  const target = forwardPrice(spot, rate, dividend, days / 365);
  const tol = Math.max(Math.abs(target) * 0.005, 0.75);
  return { target, low: target - tol, high: target + tol };
}

export type PriceLevel = 1 | 2 | 3 | 4 | 5;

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

function atmCall(spot: number, ratePct: number, divPct: number, days: number, atmPct: number): number {
  const rate = ratePct / 100;
  const dividend = divPct / 100;
  const time = days / 365;
  const forward = forwardPrice(spot, rate, dividend, time);
  return quoteAt(forward, forward, time, rate, dividend, atmPct / 100).call;
}

export function priceCase(caseId: number): PriceQuiz {
  const level = priceLevel(caseId);
  const rand = rng(caseId * 1000 + 2);
  if (level === 1) {
    const spot = 100;
    const ratePct = 4;
    const divPct = 1.5;
    const days = 30;
    const atmPct = onGrid(rand, 15, 40, 0.5);
    const target = atmCall(spot, ratePct, divPct, days, atmPct);
    const tol = Math.max(Math.abs(target) * 0.1, 0.35);
    return { level, target, low: target - tol, high: target + tol, locks: { spot, ratePct, divPct, days } };
  }
  if (level === 2) {
    const ratePct = 4;
    const divPct = 1.5;
    const days = 30;
    const spot = onGrid(rand, 70, 150, 1);
    const atmPct = onGrid(rand, 15, 40, 0.5);
    const target = atmCall(spot, ratePct, divPct, days, atmPct);
    const tol = Math.max(Math.abs(target) * 0.06, 0.25);
    return { level, target, low: target - tol, high: target + tol, locks: { ratePct, divPct, days } };
  }
  if (level === 3) {
    const ratePct = 4;
    const divPct = 1.5;
    const spot = onGrid(rand, 70, 150, 1);
    const days = onGrid(rand, 10, 120, 1);
    const atmPct = onGrid(rand, 15, 40, 0.5);
    const target = atmCall(spot, ratePct, divPct, days, atmPct);
    const tol = Math.max(Math.abs(target) * 0.05, 0.22);
    return { level, target, low: target - tol, high: target + tol, locks: { ratePct, divPct } };
  }
  if (level === 4) {
    const divPct = 1.5;
    const spot = onGrid(rand, 50, 180, 1);
    const days = onGrid(rand, 10, 160, 1);
    const ratePct = onGrid(rand, 0, 6, 0.1);
    const atmPct = onGrid(rand, 12, 45, 0.5);
    const target = atmCall(spot, ratePct, divPct, days, atmPct);
    const tol = Math.max(Math.abs(target) * 0.045, 0.2);
    return { level, target, low: target - tol, high: target + tol, locks: { divPct } };
  }
  const spot = onGrid(rand, 40, 200, 1);
  const ratePct = onGrid(rand, 0, 8, 0.1);
  const divPct = onGrid(rand, 0, 4, 0.1);
  const days = onGrid(rand, 10, 180, 1);
  const atmPct = onGrid(rand, 10, 50, 0.5);
  const target = atmCall(spot, ratePct, divPct, days, atmPct);
  const tol = Math.max(Math.abs(target) * 0.04, 0.2);
  return { level, target, low: target - tol, high: target + tol, locks: {} };
}

export function deltaCase(caseId: number): { target: number; low: number; high: number } {
  const rand = rng(caseId * 1000 + 3);
  const days = Math.round(between(rand, 14, 160));
  const atm = between(rand, 0.15, 0.45);
  const slope = between(rand, -0.9, 0);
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
  const atm = between(rand, 0.16, 0.4);
  const slope = between(rand, -0.85, -0.05);
  const convexity = between(rand, 0, 1.6);
  const reads = smileReads(atm, slope, convexity);
  const band = 0.005;
  const wrap = (target: number) => ({ target, low: target - band, high: target + band });
  return { atm: wrap(reads.atm), skew90: wrap(reads.skew90), rr: wrap(reads.rr) };
}

export function smileNow(atmPct: number, slope: number, convexity: number): { atm: number; skew90: number; rr: number } {
  return smileReads(atmPct / 100, slope, convexity);
}
