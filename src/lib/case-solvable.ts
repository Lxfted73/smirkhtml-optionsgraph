/**
 * Can a student actually land each live case? Builds, for any case page and case number,
 * the levers the page leaves free (with the case-on travel and slider step the page uses),
 * the values of the held levers, and the read(s) the page checks against the band. Then it
 * searches the slider grid for a setting that lands every read inside its band.
 *
 * Used by case-solvable.test.ts to sweep every page, level and a sample of seeds. The travel
 * and hold rules mirror the pages (routes/*.tsx) using the same helpers they call
 * (case-live.ts, case-ranges.ts), so a constraint that locks a lever or narrows a range shows
 * up here as an unwinnable case. It is an independent cross-check of case-solvability.ts,
 * which owns the exhaustive 10000–59999 sweep: this one walks the actual slider stops page by
 * page, tries the generator's own setting first, then searches.
 */
import { deltaStrikes, forwardPrice } from "./black76.ts";
import { caseNumberOf, CASE_LEVELS, type CaseLevel } from "./case-number.ts";
import {
  DELTA_CASE,
  FORWARD_CASE,
  FORWARD_STEPS,
  forwardRange,
  SMILE_CASE,
  SMILE_ROWS,
  deltaRange,
  ivRange,
  priceRange,
  smileRange,
  type Range,
} from "./case-ranges.ts";
import {
  deltaLiveCase,
  deltaLiveStart,
  forwardLiveCase,
  forwardLiveStart,
  ivLiveCase,
  ivLiveStart,
  priceLiveCase,
  priceLiveStart,
  priceLiveValue,
  smileLiveCase,
  smileLiveStart,
} from "./case-live.ts";
import { ivCallPrice, ivMarketVol, smileNow } from "./cases.ts";

export type SolvablePage = "forward" | "price" | "delta" | "iv" | "smile";
export const SOLVABLE_PAGES: readonly SolvablePage[] = ["forward", "price", "delta", "iv", "smile"];

export type SolveLever = { key: string; range: Range; step: number };
export type SolveRow = { label: string; low: number; high: number };
export type SolveSpec = {
  page: SolvablePage;
  caseId: number;
  level: CaseLevel;
  /** Levers the page leaves free while the case is on. */
  free: SolveLever[];
  /** Every lever value the page starts from (held levers keep these). */
  start: Record<string, number>;
  rows: SolveRow[];
  /** The reads the page compares against `rows`, in the same order. */
  read: (state: Record<string, number>) => number[];
  /** The setting the generator built the target from, if it has one; tried first (snapped to the slider stops). */
  witness?: Record<string, number>;
};

const PRICE_LEVEL_HOLDS: Record<CaseLevel, readonly string[]> = {
  1: ["spot", "days", "rate", "div"],
  2: ["days", "rate", "div"],
  3: ["rate", "div"],
  4: ["div"],
  5: [],
};

/** IV vol slider step (routes/iv.tsx). */
export const IV_SLIDER_STEP = 0.5;

type ForwardKey = "spot" | "days" | "rate" | "div";

/** Case-on travel of a Forward lever as routes/index.tsx draws it, or null when held. */
export function forwardPageRange(caseId: number, key: ForwardKey): Range | null {
  const live = forwardLiveCase(caseId);
  const freeDiv = live.freeDiv && key === "div";
  if (!freeDiv && (live.extraHoldKeys.includes(key) || !FORWARD_CASE[live.level][key])) return null;
  return forwardRange(live.level, key, true);
}

export function forwardSolveSpec(caseId: number): SolveSpec {
  const live = forwardLiveCase(caseId);
  const start = forwardLiveStart(caseId);
  const steps = FORWARD_STEPS[live.level];
  const free: SolveLever[] = [];
  for (const [key, step] of [
    ["days", steps.days],
    ["rate", steps.rate],
    ["div", steps.div],
  ] as const) {
    const range = forwardPageRange(caseId, key);
    if (range) free.push({ key, range, step });
  }
  return {
    page: "forward",
    caseId,
    level: live.level,
    free,
    start: { spot: start.spot, days: start.days, rate: start.ratePct, div: start.divPct },
    rows: [{ label: "forward", low: live.low, high: live.high }],
    witness: live.freeDiv
      ? { div: live.input.ratePct }
      : { days: live.input.days, rate: live.input.ratePct, div: live.input.divPct },
    read: (s) => [forwardPrice(s.spot!, s.rate! / 100, s.div! / 100, s.days! / 365)],
  };
}

export function priceSolveSpec(caseId: number): SolveSpec {
  const live = priceLiveCase(caseId);
  const start = priceLiveStart(caseId);
  const level = live.level;
  const holds = new Set<string>([...PRICE_LEVEL_HOLDS[level], ...live.extraHoldKeys]);
  const free: SolveLever[] = [];
  const add = (key: "spot" | "days" | "rate" | "div" | "vol", step: number) => {
    if (holds.has(key)) return;
    // The page lets a lever move only when the level frees it (PRICE_CASE) or it is not held.
    free.push({ key, range: priceRange(level, key, true), step });
  };
  add("spot", 1);
  add("vol", 0.5);
  add("days", 1);
  add("rate", 0.1);
  add("div", 0.1);
  return {
    page: "price",
    caseId,
    level,
    free,
    start: { spot: start.spot, days: start.days, rate: start.ratePct, div: start.divPct, vol: start.atmPct },
    rows: [{ label: live.targetKind, low: live.low, high: live.high }],
    witness: {
      spot: live.input.spot,
      days: live.input.days,
      rate: live.input.ratePct,
      div: live.input.divPct,
      vol: live.input.atmPct,
    },
    read: (s) => [
      priceLiveValue(
        { spot: s.spot!, days: s.days!, ratePct: s.rate!, divPct: s.div!, atmPct: s.vol! },
        live.pinStrikePct,
        live.targetKind,
      ),
    ],
  };
}

export function deltaSolveSpec(caseId: number): SolveSpec {
  const live = deltaLiveCase(caseId);
  const start = deltaLiveStart(caseId);
  const level = live.level;
  const free: SolveLever[] = [];
  for (const [key, step] of [
    ["days", 1],
    ["vol", 0.5],
    ["slope", 0.01],
  ] as const) {
    const held = !DELTA_CASE[level][key] || live.extraHoldKeys.includes(key);
    if (!held) free.push({ key, range: deltaRange(level, key, true), step });
  }
  return {
    page: "delta",
    caseId,
    level,
    free,
    start: { days: start.days, vol: start.atmPct, slope: start.slope },
    rows: [{ label: "25Δ put K/F", low: live.low, high: live.high }],
    witness: { days: live.input.days, vol: live.input.atmPct, slope: live.input.slope },
    read: (s) => {
      const time = s.days! / 365;
      const forward = forwardPrice(100, live.ratePct / 100, live.divPct / 100, time);
      return [deltaStrikes(forward, time, s.vol! / 100, s.slope!, 0.35, 0.25).putStrike / forward];
    },
  };
}

export function smileSolveSpec(caseId: number): SolveSpec {
  const live = smileLiveCase(caseId);
  const start = smileLiveStart(caseId);
  const level = live.level;
  const free: SolveLever[] = [];
  for (const [key, step] of [
    ["vol", 0.5],
    ["slope", 0.01],
    ["convexity", 0.05],
    ["days", 1],
  ] as const) {
    const held = !SMILE_CASE[level][key] || live.extraHoldKeys.includes(key);
    if (!held) free.push({ key, range: smileRange(level, key, true), step });
  }
  const keys = live.quiz.rows ?? SMILE_ROWS[level];
  return {
    page: "smile",
    caseId,
    level,
    free,
    start: { vol: start.atmPct, slope: start.slope, convexity: start.convexity, days: start.days },
    rows: keys.map((k) => ({ label: k, low: live.quiz[k].low, high: live.quiz[k].high })),
    witness: {
      vol: live.input.atmPct,
      slope: live.input.slope,
      convexity: live.input.convexity,
      days: live.input.days,
    },
    read: (s) => {
      const now = smileNow(s.vol!, s.slope!, s.convexity!, s.days!);
      return keys.map((k) => now[k]);
    },
  };
}

/** IV rows are solved one at a time with the one vol slider; each row gets its own vol. */
export function ivSolveSpecs(caseId: number): SolveSpec[] {
  const live = ivLiveCase(caseId);
  const start = ivLiveStart(caseId);
  const { spot, ratePct, divPct } = live.input;
  const days = live.quiz.days;
  return live.quiz.rows.map((row) => ({
    page: "iv" as const,
    caseId,
    level: live.level,
    free: [{ key: "vol", range: ivRange(live.level, "vol", true), step: IV_SLIDER_STEP }],
    start: { vol: start.atmPct },
    witness: { vol: ivMarketVol(live.input, row.strikePct) },
    rows: [{ label: `${row.strikePct}% call`, low: row.low, high: row.high }],
    read: (s) => [ivCallPrice(spot, ratePct, divPct, days, row.strikePct, s.vol!)],
  }));
}

export function solveSpecs(page: SolvablePage, caseId: number): SolveSpec[] {
  if (page === "forward") return [forwardSolveSpec(caseId)];
  if (page === "price") return [priceSolveSpec(caseId)];
  if (page === "delta") return [deltaSolveSpec(caseId)];
  if (page === "smile") return [smileSolveSpec(caseId)];
  return ivSolveSpecs(caseId);
}

/** Slider stops: min, min + step, …, max (an HTML range input also allows max itself). */
export function gridOf(range: Range, step: number): number[] {
  const out: number[] = [];
  const n = Math.floor((range.max - range.min) / step + 1e-9);
  for (let i = 0; i <= n; i++) out.push(Number((range.min + i * step).toFixed(6)));
  if (out[out.length - 1]! < range.max - 1e-9) out.push(range.max);
  return out;
}

function miss(spec: SolveSpec, state: Record<string, number>): number {
  const reads = spec.read(state);
  let total = 0;
  spec.rows.forEach((row, i) => {
    const v = reads[i]!;
    const width = Math.max(row.high - row.low, 1e-12);
    if (!Number.isFinite(v)) total += 1e9;
    else if (v < row.low) total += (row.low - v) / width;
    else if (v > row.high) total += (v - row.high) / width;
  });
  return total;
}

/**
 * Search the free levers' slider stops for a setting that lands every row inside its band.
 * Small grids are searched exhaustively; larger ones by coordinate descent from the start,
 * the middle, and every corner. Returns the landing setting, or null when none was found.
 */
export function solveCase(spec: SolveSpec): Record<string, number> | null {
  const grids = spec.free.map((l) => gridOf(l.range, l.step));
  if (spec.witness) {
    // Held levers keep their start; free ones snap to the nearest slider stop.
    const state = { ...spec.start };
    spec.free.forEach((lever, i) => {
      const want = spec.witness![lever.key];
      if (want == null) return;
      state[lever.key] = grids[i]!.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
    });
    if (miss(spec, state) === 0) return state;
  }
  const size = grids.reduce((n, g) => n * g.length, 1);
  if (size <= 40000) {
    const state = { ...spec.start };
    const walk = (i: number): boolean => {
      if (i === grids.length) return miss(spec, state) === 0;
      for (const v of grids[i]!) {
        state[spec.free[i]!.key] = v;
        if (walk(i + 1)) return true;
      }
      return false;
    };
    return walk(0) ? state : null;
  }
  const seeds: Record<string, number>[] = [{ ...spec.start }];
  seeds.push({ ...spec.start, ...Object.fromEntries(spec.free.map((l, i) => [l.key, grids[i]![grids[i]!.length >> 1]!])) });
  const corners = 1 << spec.free.length;
  for (let m = 0; m < corners; m++) {
    seeds.push({
      ...spec.start,
      ...Object.fromEntries(spec.free.map((l, i) => [l.key, (m >> i) & 1 ? l.range.max : l.range.min])),
    });
  }
  for (const seed of seeds) {
    const state = { ...seed };
    let best = miss(spec, state);
    for (let pass = 0; pass < 8 && best > 0; pass++) {
      const before = best;
      spec.free.forEach((lever, i) => {
        let pick = state[lever.key]!;
        for (const v of grids[i]!) {
          state[lever.key] = v;
          const m = miss(spec, state);
          if (m < best) {
            best = m;
            pick = v;
            if (m === 0) break;
          }
        }
        state[lever.key] = pick;
      });
      if (best >= before) break;
    }
    if (best === 0) return state;
  }
  return null;
}

/** Every unwinnable case in a sweep: page, case number and the closest miss found. */
export function unsolvableCases(
  pages: readonly SolvablePage[],
  seeds: Iterable<number>,
  levels: readonly CaseLevel[] = CASE_LEVELS,
): { page: SolvablePage; caseId: number; row: string }[] {
  const seedList = [...seeds];
  const out: { page: SolvablePage; caseId: number; row: string }[] = [];
  for (const page of pages) {
    for (const level of levels) {
      for (const seed of seedList) {
        const caseId = caseNumberOf(level, seed);
        for (const spec of solveSpecs(page, caseId)) {
          if (!solveCase(spec)) out.push({ page, caseId, row: spec.rows.map((r) => r.label).join("+") });
        }
      }
    }
  }
  return out;
}
