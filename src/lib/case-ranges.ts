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

/** Snap a lever onto a closed range and step grid, staying inside the range. */
export function snapToGrid(value: number, range: Range, step: number): number {
  const clamped = clampToRange(value, range);
  if (!(step > 0)) return clamped;
  const n = Math.round((clamped - range.min) / step);
  const snapped = range.min + n * step;
  return clampToRange(Number(snapped.toFixed(8)), range);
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
  slope: { mean: -0.45, sd: 0.15 },
  convexity: { mean: 0.4, sd: 0.3 },
} as const;

/** Minimum distance from normal, in standard deviations, for the statistical levers. 0 means draw anywhere in range. */
export const TAIL_SIGMA: Record<PriceLevelId, number> = { 1: 0, 2: 0, 3: 0, 4: 2, 5: 3 };

export function priceRange(level: PriceLevelId, lever: PriceLeverKey, caseOn: boolean): Range {
  if (!caseOn) return PRICE_OPEN[lever];
  return PRICE_CASE[level][lever] ?? PRICE_OPEN[lever];
}

/**
 * Forward, five levels. Spot is held in every level. Difficulty goes up by freeing more of the
 * other levers in F = S·exp((r−q)T), widening their ranges, tightening the match band, and
 * (at levels 4 and 5) using finer rate and dividend steps.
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

/**
 * Half-width of the band around the forward target, in dollars on a stock held at 100.
 * Tightens as the level rises, so a harder case needs a closer match and finer lever work.
 *
 * Why these widths: at held carry (r=4%, q=1.5%) one day moves F by about $0.007. A 0.1%
 * rate or dividend step moves F by about $0.008 at 30 days and $0.049 at 180 days; a 0.01%
 * step is a tenth of that. L1 (±$0.25, days only) is a neighborhood of about a month. L2
 * (±$0.12) still leaves room on days and a 0.1% rate grid. L3 (±$0.05) is about one 0.1%
 * carry step at 90 days, so rate and dividend both have to be close. L4 (±$0.03) and L5
 * (±$0.015) are about a 0.1% step at most tenors: every L4/L5 case starts where no single
 * lever can land it (see FORWARD_MULTI_LEVER_LEVELS in case-live.ts), so the band was widened
 * a little from ±$0.02 / ±$0.01 to keep two-lever landings fair; the fine steps still matter.
 */
export const FORWARD_TOLERANCE: Record<PriceLevelId, number> = {
  1: 0.25,
  2: 0.12,
  3: 0.05,
  4: 0.03,
  5: 0.015,
};

/** Slider and generator steps for each Forward lever, by level. Days stay at 1. */
export const FORWARD_STEPS: Record<PriceLevelId, { days: number; rate: number; div: number }> = {
  1: { days: 1, rate: 0.1, div: 0.1 },
  2: { days: 1, rate: 0.1, div: 0.1 },
  3: { days: 1, rate: 0.1, div: 0.1 },
  4: { days: 1, rate: 0.01, div: 0.01 },
  5: { days: 1, rate: 0.01, div: 0.01 },
};

/** When the case is off, rate and dividend keep the fine 0.01 step so a typed value is not snapped away. */
export const FORWARD_STEPS_OPEN = { days: 1, rate: 0.01, div: 0.01 } as const;

export function forwardSteps(level: PriceLevelId, caseOn: boolean) {
  return caseOn ? FORWARD_STEPS[level] : FORWARD_STEPS_OPEN;
}

export function forwardRange(level: PriceLevelId, lever: ForwardLeverKey, caseOn: boolean): Range {
  if (!caseOn) return FORWARD_OPEN[lever];
  return FORWARD_CASE[level][lever] ?? FORWARD_OPEN[lever];
}

/** Dividend travel the Forward page actually gives when dividend is the free futures lever. */
export function forwardDivTravel(level: PriceLevelId): Range {
  return FORWARD_CASE[level].div ?? FORWARD_OPEN.div;
}

/**
 * Delta. The levers are days, ATM vol and slope. Spot, rate and dividend are not on the page and
 * sit at 100, 4% and 1.5% in every case. A lever missing from DELTA_CASE[level] is held at
 * DELTA_HELD. Levels 4 and 5 draw vol and slope from the tails (TAIL_SIGMA) of NORMAL.
 */
export type DeltaLeverKey = "days" | "vol" | "slope";

export const DELTA_OPEN: Record<DeltaLeverKey, Range> = {
  days: r(1, 365),
  vol: r(5, 80),
  slope: r(-1.2, 0.6),
};

export const DELTA_HELD = { days: 30, atmPct: 22, slope: -0.45 } as const;

export const DELTA_CASE: Record<PriceLevelId, Partial<Record<DeltaLeverKey, Range>>> = {
  1: { vol: r(15, 40) },
  2: { days: r(14, 90), vol: r(15, 40) },
  3: { days: r(14, 120), vol: r(15, 40), slope: r(-0.9, 0) },
  4: { days: r(10, 160), vol: r(12, 45), slope: r(-1, 0.1) },
  5: { days: r(7, 180), vol: r(10, 50), slope: r(-1.1, 0.2) },
};

/** Half-width of the band around the target put strike / forward. Tighter as the level rises. */
export const DELTA_TOLERANCE: Record<PriceLevelId, number> = {
  1: 0.02,
  2: 0.015,
  3: 0.012,
  4: 0.01,
  5: 0.008,
};

export function deltaRange(level: PriceLevelId, lever: DeltaLeverKey, caseOn: boolean): Range {
  if (!caseOn) return DELTA_OPEN[lever];
  return DELTA_CASE[level][lever] ?? DELTA_OPEN[lever];
}

/**
 * Smile. The levers are ATM vol, slope and convexity. A lever missing from SMILE_CASE[level] is held
 * at SMILE_HELD. Levels 4 and 5 draw all three from the tails (TAIL_SIGMA) of NORMAL.
 * SMILE_ROWS says which reads the case asks for: only the ones the free levers can change.
 */
export type SmileLeverKey = "vol" | "slope" | "convexity" | "days";
export type SmileRowKey = "atm" | "skew90" | "rr";

export const SMILE_OPEN: Record<SmileLeverKey, Range> = {
  vol: r(5, 80),
  slope: r(-1.2, 0.6),
  convexity: r(0, 8),
  days: r(1, 365),
};

/**
 * The curve σ(k) = σATM + α·k + β·k² has no T in it, so days cannot change a vol read at a fixed k
 * (the 90% skew). Days moves where the 25-delta strikes sit, so it moves the 25Δ gap. The case
 * holds days at 30 until level 4.
 */
export const SMILE_HELD = { atmPct: 22, slope: -0.45, convexity: 0.35, days: 30 } as const;

export const SMILE_CASE: Record<PriceLevelId, Partial<Record<SmileLeverKey, Range>>> = {
  1: { vol: r(16, 40) },
  2: { vol: r(16, 40), slope: r(-0.85, -0.05) },
  3: { vol: r(16, 40), slope: r(-0.85, -0.05), convexity: r(0, 1.6) },
  4: { vol: r(12, 45), slope: r(-1, 0.1), convexity: r(0, 3), days: r(7, 120) },
  5: { vol: r(10, 50), slope: r(-1.1, 0.2), convexity: r(0, 4), days: r(7, 180) },
};

export const SMILE_ROWS: Record<PriceLevelId, SmileRowKey[]> = {
  1: ["atm"],
  2: ["atm", "skew90"],
  3: ["atm", "skew90", "rr"],
  4: ["atm", "skew90", "rr"],
  5: ["atm", "skew90", "rr"],
};

/** Half-width of the band around each target read, in vol (0.005 is half a vol point). Tighter as the level rises. */
export const SMILE_TOLERANCE: Record<PriceLevelId, number> = {
  1: 0.008,
  2: 0.007,
  3: 0.006,
  4: 0.005,
  5: 0.004,
};

export function smileRange(level: PriceLevelId, lever: SmileLeverKey, caseOn: boolean): Range {
  if (!caseOn) return SMILE_OPEN[lever];
  return SMILE_CASE[level][lever] ?? SMILE_OPEN[lever];
}

/**
 * Implied vol. The user moves only vol. Spot, days, rate and dividend are held.
 * Levels 1–2 quote one at-the-money call. Levels 3–5 quote several strikes whose
 * hidden vols come from σ(k) = σATM + α·k + β·k². Levels 4 and 5 draw ATM vol,
 * slope and convexity from the tails of NORMAL.
 */
export type IvLeverKey = "vol";

export const IV_OPEN: Record<IvLeverKey, Range> = {
  vol: r(5, 80),
};

export const IV_HELD = {
  spot: 100,
  days: 30,
  ratePct: 4,
  divPct: 1.5,
  slope: 0,
  convexity: 0,
} as const;

/**
 * Time to expiry used to print the case. L1 and L2 hold 30 days. L3–L5 draw a
 * seeded value inside these ranges, which only widen (same bounds as Delta at
 * the same levels). Days is not a solve lever; only vol is.
 */
export const IV_DAYS: Record<PriceLevelId, Range | null> = {
  1: null,
  2: null,
  3: r(14, 120),
  4: r(10, 160),
  5: r(7, 180),
};

/** Practice (case off) travel for the days control on the IV page. */
export const IV_DAYS_OPEN = r(7, 365);

/** Allowed strikes (% of F). Each case uses exactly one, drawn from this pool. */
export const IV_STRIKES: Record<PriceLevelId, readonly number[]> = {
  1: [100],
  2: [100],
  3: [90, 100, 110],
  4: [90, 95, 100, 105, 110],
  5: [90, 95, 100, 105, 110],
};

export const IV_CASE: Record<PriceLevelId, Partial<Record<IvLeverKey, Range>>> = {
  1: { vol: r(15, 40) },
  2: { vol: r(15, 40) },
  3: { vol: r(15, 40) },
  4: { vol: r(12, 45) },
  5: { vol: r(10, 50) },
};

/** Mild smile ranges used to draw hidden slope and convexity at level 3 (not tails). */
export const IV_SMILE_L3 = { slope: r(-0.85, -0.05), convexity: r(0, 1.6) } as const;

/**
 * Half-width of the band around each market call price, in dollars.
 * Tightens as the level rises. The generated true vol sits on the 0.5 vol grid,
 * so the exact price is always hittable.
 */
export const IV_TOLERANCE: Record<PriceLevelId, number> = {
  1: 0.15,
  2: 0.1,
  3: 0.06,
  4: 0.04,
  5: 0.025,
};

export function ivRange(level: PriceLevelId, lever: IvLeverKey, caseOn: boolean): Range {
  if (!caseOn) return IV_OPEN[lever];
  return IV_CASE[level][lever] ?? IV_OPEN[lever];
}

export const GREEKS_TRAVEL = {
  strike: { open: r(70, 130), case: r(80, 120) },
} satisfies Record<string, Travel>;

export type CasePage = "price" | "forward" | "delta" | "smile" | "greeks" | "iv";
