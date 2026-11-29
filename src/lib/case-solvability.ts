/**
 * Reachable-state checks for live cases. A case is winnable in slider mode when
 * some on-grid lever combination in the case travel lands inside the band, and
 * answerable in Type mode when some in-range (not necessarily on-grid) values do.
 */
import { deltaStrikes, forwardPrice } from "./black76.ts";
import {
  deltaLiveCase,
  forwardLiveCase,
  ivLiveCase,
  priceLiveCase,
  priceLiveValue,
  smileLiveCase,
} from "./case-live.ts";
import {
  DELTA_CASE,
  DELTA_OPEN,
  FORWARD_CASE,
  FORWARD_OPEN,
  FORWARD_STEPS,
  IV_CASE,
  IV_OPEN,
  PRICE_CASE,
  PRICE_OPEN,
  SMILE_CASE,
  SMILE_OPEN,
  forwardDivTravel,
  type Range,
} from "./case-ranges.ts";
import { ivCallPrice, smileNow, type PriceLevel } from "./cases.ts";

export type CaseQuizPage = "forward" | "price" | "delta" | "iv" | "smile";
export type SolveMode = "slider" | "type";

export const QUIZ_PAGES: readonly CaseQuizPage[] = ["forward", "price", "delta", "iv", "smile"];
export const QUIZ_LEVELS: readonly PriceLevel[] = [1, 2, 3, 4, 5];

export function caseIdRange(level: PriceLevel): { lo: number; hi: number } {
  const lo = level * 10000;
  return { lo, hi: lo + 9999 };
}

function inRange(value: number, range: Range): boolean {
  return value >= range.min - 1e-9 && value <= range.max + 1e-9;
}

function onStep(value: number, range: Range, step: number): boolean {
  const n = Math.round((value - range.min) / step);
  return Math.abs(value - (range.min + n * step)) < 1e-6;
}

function reachable(value: number, range: Range, step: number, mode: SolveMode): boolean {
  if (!inRange(value, range)) return false;
  return mode === "type" || onStep(value, range, step);
}

function forwardFail(id: number, mode: SolveMode): string | null {
  const live = forwardLiveCase(id);
  const level = live.level;
  const held = (key: "spot" | "days" | "rate" | "div") => {
    if (live.freeDiv && key === "div") return false;
    if (live.extraHoldKeys.includes(key)) return true;
    return !FORWARD_CASE[level][key];
  };
  const rangeOf = (key: "spot" | "days" | "rate" | "div") =>
    held(key) ? FORWARD_OPEN[key] : (FORWARD_CASE[level][key] ?? FORWARD_OPEN[key]);
  const steps = FORWARD_STEPS[level];
  const sol = { ...live.input };
  if (live.freeDiv) sol.divPct = sol.ratePct;
  const free: { key: "days" | "rate" | "div"; value: number }[] = [];
  if (!held("days")) free.push({ key: "days", value: sol.days });
  if (!held("rate")) free.push({ key: "rate", value: sol.ratePct });
  if (!held("div")) free.push({ key: "div", value: sol.divPct });
  for (const lever of free) {
    const step = lever.key === "days" ? steps.days : lever.key === "rate" ? steps.rate : steps.div;
    if (!reachable(lever.value, rangeOf(lever.key), step, mode)) {
      return `${id}: free ${lever.key}=${lever.value} not reachable`;
    }
  }
  const value = forwardPrice(sol.spot, sol.ratePct / 100, sol.divPct / 100, sol.days / 365);
  if (value < live.low - 1e-9 || value > live.high + 1e-9) {
    return `${id}: F=${value} outside ${live.low}-${live.high}`;
  }
  return null;
}

function priceFail(id: number, mode: SolveMode): string | null {
  const live = priceLiveCase(id);
  const level = live.level;
  const levelHolds: ("spot" | "days" | "rate" | "div")[] =
    level === 1
      ? ["spot", "days", "rate", "div"]
      : level === 2
        ? ["days", "rate", "div"]
        : level === 3
          ? ["rate", "div"]
          : level === 4
            ? ["div"]
            : [];
  const held = (key: "spot" | "days" | "rate" | "div" | "vol") =>
    live.extraHoldKeys.includes(key) || (key !== "vol" && levelHolds.includes(key));
  const rangeOf = (key: "spot" | "vol" | "days" | "rate" | "div") =>
    PRICE_CASE[level][key] ?? PRICE_OPEN[key];
  const stepOf = { spot: 1, vol: 0.5, days: 1, rate: 0.1, div: 0.1 } as const;
  const sol = live.input;
  const frees: { key: keyof typeof stepOf; value: number }[] = [];
  if (!held("spot")) frees.push({ key: "spot", value: sol.spot });
  if (!held("vol")) frees.push({ key: "vol", value: sol.atmPct });
  if (!held("days")) frees.push({ key: "days", value: sol.days });
  if (!held("rate")) frees.push({ key: "rate", value: sol.ratePct });
  if (!held("div")) frees.push({ key: "div", value: sol.divPct });
  for (const lever of frees) {
    if (!reachable(lever.value, rangeOf(lever.key), stepOf[lever.key], mode)) {
      return `${id}: free ${lever.key}=${lever.value} not reachable`;
    }
  }
  const value = priceLiveValue(sol, live.pinStrikePct, live.targetKind);
  if (value < live.low - 1e-9 || value > live.high + 1e-9) {
    return `${id}: price ${value} outside ${live.low}-${live.high}`;
  }
  return null;
}

function deltaValue(
  days: number,
  atmPct: number,
  slope: number,
  ratePct: number,
  divPct: number,
): number {
  const time = days / 365;
  const forward = forwardPrice(100, ratePct / 100, divPct / 100, time);
  const strike = deltaStrikes(forward, time, atmPct / 100, slope, 0.35, 0.25).putStrike;
  return strike / forward;
}

function deltaFail(id: number, mode: SolveMode): string | null {
  const live = deltaLiveCase(id);
  const level = live.level;
  const held = (key: "days" | "vol" | "slope") =>
    !DELTA_CASE[level][key] || live.extraHoldKeys.includes(key);
  const rangeOf = (key: "days" | "vol" | "slope") => DELTA_CASE[level][key] ?? DELTA_OPEN[key];
  const stepOf = { days: 1, vol: 0.5, slope: 0.01 } as const;
  const sol = live.input;
  const frees: { key: keyof typeof stepOf; value: number }[] = [];
  if (!held("days")) frees.push({ key: "days", value: sol.days });
  if (!held("vol")) frees.push({ key: "vol", value: sol.atmPct });
  if (!held("slope")) frees.push({ key: "slope", value: sol.slope });
  for (const lever of frees) {
    if (!reachable(lever.value, rangeOf(lever.key), stepOf[lever.key], mode)) {
      return `${id}: free ${lever.key}=${lever.value} not reachable`;
    }
  }
  const value = deltaValue(sol.days, sol.atmPct, sol.slope, live.ratePct, live.divPct);
  if (value < live.low - 1e-9 || value > live.high + 1e-9) {
    return `${id}: moneyness ${value} outside ${live.low}-${live.high}`;
  }
  return null;
}

function ivFail(id: number, mode: SolveMode): string | null {
  const live = ivLiveCase(id);
  const range = IV_CASE[live.level].vol ?? IV_OPEN.vol;
  const step = 0.5;
  const input = live.input;
  for (const row of live.quiz.rows) {
    if (mode === "type") {
      let hit = false;
      // Exact true-vol or any in-range 0.01 step is enough to call Type answerable;
      // the UI accepts any number in [min, max]. Scan the 0.5 grid first, then a
      // fine mesh only if needed — but a grid hit already proves a typed value works.
      for (let vol = range.min; vol <= range.max + 1e-9; vol = Number((vol + step).toFixed(4))) {
        const px = ivCallPrice(
          input.spot,
          input.ratePct,
          input.divPct,
          input.days,
          row.strikePct,
          vol,
        );
        if (px >= row.low && px <= row.high) {
          hit = true;
          break;
        }
      }
      if (!hit) return `${id}: no in-range vol hits ${row.strikePct}% band`;
    } else {
      let hit = false;
      for (let vol = range.min; vol <= range.max + 1e-9; vol = Number((vol + step).toFixed(4))) {
        const px = ivCallPrice(
          input.spot,
          input.ratePct,
          input.divPct,
          input.days,
          row.strikePct,
          vol,
        );
        if (px >= row.low && px <= row.high) {
          hit = true;
          break;
        }
      }
      if (!hit) return `${id}: no slider vol hits ${row.strikePct}% band`;
    }
  }
  return null;
}

function smileFail(id: number, mode: SolveMode): string | null {
  const live = smileLiveCase(id);
  const level = live.level;
  const held = (key: "vol" | "slope" | "convexity" | "days") =>
    !SMILE_CASE[level][key] || live.extraHoldKeys.includes(key);
  const rangeOf = (key: "vol" | "slope" | "convexity" | "days") =>
    SMILE_CASE[level][key] ?? SMILE_OPEN[key];
  const stepOf = { vol: 0.5, slope: 0.01, convexity: 0.05, days: 1 } as const;
  const sol = live.input;
  const levers = [
    ["vol", sol.atmPct],
    ["slope", sol.slope],
    ["convexity", sol.convexity],
    ["days", sol.days],
  ] as const;
  for (const [key, value] of levers) {
    if (held(key)) continue;
    if (!reachable(value, rangeOf(key), stepOf[key], mode)) {
      return `${id}: free ${key}=${value} not reachable`;
    }
  }
  const reads = smileNow(sol.atmPct, sol.slope, sol.convexity, sol.days);
  for (const [name, band] of [
    ["atm", live.quiz.atm],
    ["skew90", live.quiz.skew90],
    ["rr", live.quiz.rr],
  ] as const) {
    const value = reads[name];
    if (value < band.low - 1e-9 || value > band.high + 1e-9) {
      return `${id}: ${name} ${value} outside ${band.low}-${band.high}`;
    }
  }
  return null;
}

const FAIL: Record<CaseQuizPage, (id: number, mode: SolveMode) => string | null> = {
  forward: forwardFail,
  price: priceFail,
  delta: deltaFail,
  iv: ivFail,
  smile: smileFail,
};

export function caseUnwinnable(page: CaseQuizPage, caseId: number, mode: SolveMode): string | null {
  return FAIL[page](caseId, mode);
}

/** First failing case id in [lo, hi], or null if all are winnable. */
export function firstUnwinnable(
  page: CaseQuizPage,
  lo: number,
  hi: number,
  mode: SolveMode,
): string | null {
  for (let id = lo; id <= hi; id++) {
    const fail = caseUnwinnable(page, id, mode);
    if (fail) return fail;
  }
  return null;
}

export { forwardDivTravel, inRange };
