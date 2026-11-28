/**
 * Two travels for every lever.
 *
 * Open: the case is off, full slider travel, nothing snaps back.
 * Case: the case is on, travel shrinks to the range the case generator samples.
 *
 * The generators in cases.ts read their bounds from here, so a slider range and a
 * sampled target cannot drift apart.
 */

export type Range = { min: number; max: number };

export type Travel = { open: Range; case: Range };

const r = (min: number, max: number): Range => ({ min, max });

export function travelOf(travel: Travel, caseOn: boolean): Range {
  return caseOn ? travel.case : travel.open;
}

export function clampToRange(value: number, range: Range): number {
  return Math.min(range.max, Math.max(range.min, value));
}

export type PriceLevelId = 1 | 2 | 3 | 4 | 5;
export type PriceLeverKey = "spot" | "vol" | "days" | "rate" | "div";

/** Open travel on Price: what the sliders allowed before cases got ranges. */
export const PRICE_OPEN: Record<PriceLeverKey, Range> = {
  spot: r(20, 400),
  vol: r(5, 80),
  days: r(1, 365),
  rate: r(0, 10),
  div: r(0, 8),
};

/** Held at a constant by the case. */
export const PRICE_HELD = { spot: 100, days: 30, ratePct: 4, divPct: 1.5 } as const;

/** Free levers and their case range, per level. A lever that is missing is held. */
export const PRICE_CASE: Record<PriceLevelId, Partial<Record<PriceLeverKey, Range>>> = {
  1: { vol: r(15, 40) },
  2: { spot: r(70, 150), vol: r(15, 40) },
  3: { spot: r(70, 150), days: r(10, 120), vol: r(15, 40) },
  4: { spot: r(50, 180), days: r(10, 160), rate: r(0, 6), vol: r(12, 45) },
  5: { spot: r(40, 200), days: r(10, 180), rate: r(0, 8), div: r(0, 4), vol: r(10, 50) },
};

export function priceRange(level: PriceLevelId, lever: PriceLeverKey, caseOn: boolean): Range {
  if (!caseOn) return PRICE_OPEN[lever];
  return PRICE_CASE[level][lever] ?? PRICE_OPEN[lever];
}

export const FORWARD_TRAVEL = {
  spot: { open: r(20, 400), case: r(50, 200) },
  rate: { open: r(0, 10), case: r(0, 8) },
  div: { open: r(0, 8), case: r(0, 4) },
  days: { open: r(1, 365), case: r(7, 180) },
} satisfies Record<string, Travel>;

export const DELTA_TRAVEL = {
  days: { open: r(1, 365), case: r(14, 160) },
  vol: { open: r(5, 80), case: r(15, 45) },
  slope: { open: r(-1.2, 0.6), case: r(-0.9, 0) },
} satisfies Record<string, Travel>;

export const SMILE_TRAVEL = {
  vol: { open: r(5, 80), case: r(16, 40) },
  slope: { open: r(-1.2, 0.6), case: r(-0.85, -0.05) },
  convexity: { open: r(0, 8), case: r(0, 1.6) },
} satisfies Record<string, Travel>;

export const PROBE_TRAVEL = {
  strike: { open: r(70, 130), case: r(80, 120) },
} satisfies Record<string, Travel>;

export type CasePage = "price" | "forward" | "delta" | "smile" | "probe";
