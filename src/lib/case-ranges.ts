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

/**
 * What "normal" means, so the harder levels can say how far out they are. Levels 4 and 5 draw their
 * targets from the tails: 2 standard deviations from normal at level 4, 3 at level 5. The travel
 * ranges above do not change. The tail only decides where the target is drawn inside them.
 * Rare but plausible: a vol spike, very high or very low rates, a big dividend or none.
 */
export const NORMAL = {
  vol: { mean: 25, sd: 5 },
  rate: { mean: 4, sd: 1 },
  div: { mean: 1.5, sd: 0.5 },
} as const;

/** Minimum distance from normal, in standard deviations, for the statistical levers. 0 means draw anywhere in range. */
export const TAIL_SIGMA: Record<PriceLevelId, number> = { 1: 0, 2: 0, 3: 0, 4: 2, 5: 3 };

export function priceRange(level: PriceLevelId, lever: PriceLeverKey, caseOn: boolean): Range {
  if (!caseOn) return PRICE_OPEN[lever];
  return PRICE_CASE[level][lever] ?? PRICE_OPEN[lever];
}

/**
 * Forward, five levels. Spot is held in every level. Difficulty goes up by freeing more of the
 * other levers in F = S·exp((r−q)T) and by widening their ranges.
 * A lever that is missing from FORWARD_CASE[level] is held at FORWARD_HELD.
 */
export type ForwardLeverKey = "spot" | "days" | "rate" | "div";

export const FORWARD_OPEN: Record<ForwardLeverKey, Range> = {
  spot: r(20, 400),
  days: r(1, 365),
  rate: r(0, 10),
  div: r(0, 8),
};

export const FORWARD_HELD = { spot: 100, ratePct: 4, divPct: 1.5 } as const;

export const FORWARD_CASE: Record<PriceLevelId, Partial<Record<ForwardLeverKey, Range>>> = {
  1: { days: r(7, 90) },
  2: { days: r(7, 120), rate: r(0, 4) },
  3: { days: r(7, 150), rate: r(0, 6), div: r(0, 2) },
  4: { days: r(7, 180), rate: r(0, 8), div: r(0, 3) },
  5: { days: r(7, 180), rate: r(0, 8), div: r(0, 4) },
};

/** Half-width of the band around the forward target, in dollars on a stock held at 100. */
export const FORWARD_TOLERANCE: Record<PriceLevelId, number> = { 1: 0.03, 2: 0.05, 3: 0.07, 4: 0.09, 5: 0.12 };

export function forwardRange(level: PriceLevelId, lever: ForwardLeverKey, caseOn: boolean): Range {
  if (!caseOn) return FORWARD_OPEN[lever];
  return FORWARD_CASE[level][lever] ?? FORWARD_OPEN[lever];
}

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
