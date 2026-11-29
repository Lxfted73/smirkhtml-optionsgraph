/**
 * The interchange format for cases, and the checks that decide whether a record is acceptable.
 * Schema id: "smirk-cases/1". A file is { schema, cases: CaseRecord[] }.
 *
 * Inputs use the app's own units (percent for rate, dividend and vol; days; dollars). The target is
 * what the app computes from the inputs, so a record is checkable without trusting its author.
 * Greeks and Book cases (greeks-cases.ts, book-cases.ts) are not part of this format yet.
 */
import { forwardPrice } from "./black76.ts";
import { deltaTargetRatio, type DeltaTarget } from "./delta-target.ts";
import { CASE_LEVELS, isCaseNumber, levelOfCase, type CaseLevel } from "./case-number.ts";
import {
  DELTA_CASE,
  DELTA_HELD,
  DELTA_OPEN,
  FORWARD_CASE,
  FORWARD_HELD,
  FORWARD_OPEN,
  NORMAL,
  PRICE_CASE,
  PRICE_HELD,
  PRICE_OPEN,
  SMILE_CASE,
  SMILE_HELD,
  SMILE_OPEN,
  type Range,
} from "./case-ranges.ts";
import {
  atmCall,
  deltaInputs,
  forwardInputs,
  priceInputs,
  smileInputs,
  smileNow,
  deltaAsk,
} from "./cases.ts";

export const SCHEMA_ID = "smirk-cases/1";
export type CasePageId = "forward" | "price" | "delta" | "smile";
export const CASE_PAGES: CasePageId[] = ["forward", "price", "delta", "smile"];
export type Origin = "synthetic" | "real";

/** Input keys per page, in app units. */
export const INPUT_KEYS: Record<CasePageId, string[]> = {
  forward: ["spot", "days", "ratePct", "divPct"],
  price: ["spot", "days", "ratePct", "divPct", "atmPct"],
  delta: ["days", "atmPct", "slope"],
  smile: ["atmPct", "slope", "convexity", "days"],
};

/** Target keys per page. */
export const TARGET_KEYS: Record<CasePageId, string[]> = {
  forward: ["forward"],
  price: ["atmCall"],
  /** K/F of the strike with the case’s asked delta (`deltaTarget(caseNumber)`: a put or call, 10–40Δ). */
  delta: ["strikeOverForward"],
  smile: ["atm", "skew90", "rr"],
};

type Table = {
  open: Record<string, Range>;
  held: Record<string, number>;
  free: Record<number, Record<string, Range | undefined>>;
  /** Input key -> key used in the range tables. */
  lever: Record<string, string>;
  /** Input key -> NORMAL entry, for the levers the tails apply to. */
  normal: Record<string, { mean: number; sd: number }>;
};

const TABLES: Record<CasePageId, Table> = {
  forward: {
    open: {
      spot: FORWARD_OPEN.spot,
      days: FORWARD_OPEN.days,
      ratePct: FORWARD_OPEN.rate,
      divPct: FORWARD_OPEN.div,
    },
    held: { spot: FORWARD_HELD.spot, ratePct: FORWARD_HELD.ratePct, divPct: FORWARD_HELD.divPct },
    free: FORWARD_CASE as never,
    lever: { spot: "spot", days: "days", ratePct: "rate", divPct: "div" },
    normal: { ratePct: NORMAL.rate, divPct: NORMAL.div },
  },
  price: {
    open: {
      spot: PRICE_OPEN.spot,
      days: PRICE_OPEN.days,
      ratePct: PRICE_OPEN.rate,
      divPct: PRICE_OPEN.div,
      atmPct: PRICE_OPEN.vol,
    },
    held: {
      spot: PRICE_HELD.spot,
      days: PRICE_HELD.days,
      ratePct: PRICE_HELD.ratePct,
      divPct: PRICE_HELD.divPct,
    },
    free: PRICE_CASE as never,
    lever: { spot: "spot", days: "days", ratePct: "rate", divPct: "div", atmPct: "vol" },
    normal: { ratePct: NORMAL.rate, divPct: NORMAL.div, atmPct: NORMAL.vol },
  },
  delta: {
    open: { days: DELTA_OPEN.days, atmPct: DELTA_OPEN.vol, slope: DELTA_OPEN.slope },
    held: { days: DELTA_HELD.days, atmPct: DELTA_HELD.atmPct, slope: DELTA_HELD.slope },
    free: DELTA_CASE as never,
    lever: { days: "days", atmPct: "vol", slope: "slope" },
    normal: { atmPct: NORMAL.vol, slope: NORMAL.slope },
  },
  smile: {
    open: {
      atmPct: SMILE_OPEN.vol,
      slope: SMILE_OPEN.slope,
      convexity: SMILE_OPEN.convexity,
      days: SMILE_OPEN.days,
    },
    held: {
      atmPct: SMILE_HELD.atmPct,
      slope: SMILE_HELD.slope,
      convexity: SMILE_HELD.convexity,
      days: SMILE_HELD.days,
    },
    free: SMILE_CASE as never,
    lever: { atmPct: "vol", slope: "slope", convexity: "convexity", days: "days" },
    normal: { atmPct: NORMAL.vol, slope: NORMAL.slope, convexity: NORMAL.convexity },
  },
};

export type RealSource = {
  ticker: string;
  /** ISO 8601 with time and zone: when the quotes were observed. */
  asOf: string;
  /** Where each number came from. At least one http(s) URL, and one per sourced field in `fields`. */
  sourceUrls: string[];
  /** Field name -> URL index or note on how it was obtained. */
  fields: Record<string, string>;
  /** The raw observation before it was put into app units. */
  raw: {
    spot: number;
    strike: number;
    side: "call" | "put";
    bid: number;
    ask: number;
    days: number;
    ratePct: number;
    divPct: number;
    ivPct?: number;
  };
  /** True when dollar amounts were divided by spot/100 so spot reads 100. */
  scaledToSpot100: boolean;
  /** Why this is a tail event, when it is one. */
  event?: string;
};

export type CaseRecord = {
  schema?: string;
  page: CasePageId;
  caseNumber: number;
  level: CaseLevel;
  origin: Origin;
  inputs: Record<string, number>;
  target: Record<string, number>;
  /** |z| from NORMAL for each tail lever on the page. Rounded to 2 places. */
  tailSigma: Record<string, number>;
  /** Optional label, for example "sector:Utilities". Not used by the generator. */
  profile?: string;
  real?: RealSource;
};

const EPS = 1e-9;
const near = (a: number, b: number, tol = 1e-6) =>
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

export function targetsFromInputs(
  page: CasePageId,
  inputs: Record<string, number>,
  caseNumber?: number,
): Record<string, number> {
  if (page === "forward") {
    return {
      forward: forwardPrice(
        inputs.spot,
        inputs.ratePct / 100,
        inputs.divPct / 100,
        inputs.days / 365,
      ),
    };
  }
  if (page === "price") {
    return {
      atmCall: atmCall(inputs.spot, inputs.ratePct, inputs.divPct, inputs.days, inputs.atmPct),
    };
  }
  if (page === "delta") {
    // The asked delta comes from the case number; without one, the classic 25Δ put.
    const ask: DeltaTarget =
      caseNumber != null && isCaseNumber(caseNumber) ? deltaAsk(caseNumber) : { side: "put", delta: 0.25 };
    return { strikeOverForward: deltaTargetRatio(ask, inputs.days, inputs.atmPct, inputs.slope, 4, 1.5) };
  }
  const reads = smileNow(inputs.atmPct, inputs.slope, inputs.convexity, inputs.days);
  return { atm: reads.atm, skew90: reads.skew90, rr: reads.rr };
}

export function tailSigmaOf(
  page: CasePageId,
  inputs: Record<string, number>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, normal] of Object.entries(TABLES[page].normal)) {
    out[key] = Number((Math.abs(inputs[key] - normal.mean) / normal.sd).toFixed(2));
  }
  return out;
}

/** What the synthetic generator draws for a case number. */
export function generate(page: CasePageId, caseNumber: number): Record<string, number> {
  if (page === "forward") {
    const i = forwardInputs(caseNumber);
    return { spot: i.spot, days: i.days, ratePct: i.ratePct, divPct: i.divPct };
  }
  if (page === "price") {
    const i = priceInputs(caseNumber);
    return { spot: i.spot, days: i.days, ratePct: i.ratePct, divPct: i.divPct, atmPct: i.atmPct };
  }
  if (page === "delta") {
    const i = deltaInputs(caseNumber);
    return { days: i.days, atmPct: i.atmPct, slope: i.slope };
  }
  const i = smileInputs(caseNumber);
  return { atmPct: i.atmPct, slope: i.slope, convexity: i.convexity, days: i.days };
}

/** True when every lever is either at its held value or free at this level and inside its range. */
export function fitsLevel(
  page: CasePageId,
  level: CaseLevel,
  inputs: Record<string, number>,
): boolean {
  const table = TABLES[page];
  for (const key of INPUT_KEYS[page]) {
    const range = table.free[level][table.lever[key]];
    const value = inputs[key];
    if (range) {
      if (value < range.min - EPS || value > range.max + EPS) return false;
    } else if (Math.abs(value - table.held[key]) > EPS) return false;
  }
  return true;
}

/**
 * The level a REAL observation belongs to: the lowest level whose free levers and held values fit it,
 * raised to 4 when a tail lever is 2 sd or more from normal and to 5 when it is 3 sd or more.
 * Null when it fits no level (outside the case travel).
 */
export function levelForReal(page: CasePageId, inputs: Record<string, number>): CaseLevel | null {
  const byRange = CASE_LEVELS.find((level) => fitsLevel(page, level, inputs));
  if (!byRange) return null;
  const z = Math.max(0, ...Object.values(tailSigmaOf(page, inputs)));
  const byTail: CaseLevel = z >= 3 ? 5 : z >= 2 ? 4 : 1;
  return Math.max(byRange, byTail) as CaseLevel;
}

/** Bounds every European option price must satisfy. Returns the violations. */
export function arbitrageProblems(raw: RealSource["raw"]): string[] {
  const out: string[] = [];
  const { spot, strike, side, bid, ask, days, ratePct, divPct } = raw;
  const t = days / 365;
  const df = Math.exp(-(ratePct / 100) * t);
  const fwd = forwardPrice(spot, ratePct / 100, divPct / 100, t);
  if (!(bid >= 0 && ask >= bid)) out.push("bid/ask must satisfy 0 <= bid <= ask");
  const mid = (bid + ask) / 2;
  const lower =
    side === "call" ? Math.max(0, df * (fwd - strike)) : Math.max(0, df * (strike - fwd));
  const upper = side === "call" ? df * fwd : df * strike;
  // Allow the half-spread: a quote may sit that far outside a bound without it being an error.
  const slack = (ask - bid) / 2 + 1e-9;
  if (mid < lower - slack)
    out.push(`mid ${mid} is below the no-arbitrage lower bound ${lower.toFixed(4)}`);
  if (mid > upper + slack)
    out.push(`mid ${mid} is above the no-arbitrage upper bound ${upper.toFixed(4)}`);
  return out;
}

export function validateRecord(rec: CaseRecord): string[] {
  const errs: string[] = [];
  const page = rec.page;
  if (!CASE_PAGES.includes(page)) return [`page must be one of ${CASE_PAGES.join(", ")}`];
  if (rec.schema != null && rec.schema !== SCHEMA_ID) errs.push(`schema must be ${SCHEMA_ID}`);
  if (!isCaseNumber(rec.caseNumber))
    errs.push("caseNumber must be a whole number from 10000 to 59999");
  else if (rec.level !== levelOfCase(rec.caseNumber)) {
    errs.push(
      `level ${rec.level} does not match caseNumber ${rec.caseNumber} (leading digit is ${levelOfCase(rec.caseNumber)})`,
    );
  }
  const keys = INPUT_KEYS[page];
  if (
    Object.keys(rec.inputs ?? {})
      .sort()
      .join() !== [...keys].sort().join()
  ) {
    errs.push(`inputs must have exactly: ${keys.join(", ")}`);
    return errs;
  }
  const table = TABLES[page];
  for (const key of keys) {
    const v = rec.inputs[key];
    if (!Number.isFinite(v)) errs.push(`inputs.${key} is not a number`);
    else if (v < table.open[key].min - EPS || v > table.open[key].max + EPS) {
      errs.push(
        `inputs.${key}=${v} is outside the open travel ${table.open[key].min} to ${table.open[key].max}`,
      );
    }
  }
  if (errs.length) return errs;
  const targets = targetsFromInputs(page, rec.inputs, rec.caseNumber);
  for (const key of TARGET_KEYS[page]) {
    if (!near(rec.target?.[key], targets[key]))
      errs.push(`target.${key}=${rec.target?.[key]} but the inputs give ${targets[key]}`);
  }
  const sig = tailSigmaOf(page, rec.inputs);
  for (const [key, z] of Object.entries(sig)) {
    if (rec.tailSigma?.[key] == null || Math.abs(rec.tailSigma[key] - z) > 0.011)
      errs.push(`tailSigma.${key} should be ${z}`);
  }
  if (rec.origin === "synthetic") {
    if (rec.real) errs.push("a synthetic record must not have a real block");
    if (isCaseNumber(rec.caseNumber)) {
      const g = generate(page, rec.caseNumber);
      for (const key of keys) {
        if (!near(rec.inputs[key], g[key], 1e-9))
          errs.push(
            `inputs.${key}=${rec.inputs[key]} but the generator gives ${g[key]} for ${rec.caseNumber}`,
          );
      }
    }
  } else if (rec.origin === "real") {
    const real = rec.real;
    if (!real) return [...errs, "a real record needs a real block"];
    const want = levelForReal(page, rec.inputs);
    if (want == null)
      errs.push("inputs fit no level's free levers and held values: outside the case travel");
    else if (want !== rec.level)
      errs.push(`level should be ${want} for these inputs, not ${rec.level}`);
    if (page === "forward" && rec.inputs.spot !== 100)
      errs.push("forward inputs.spot must be 100 (scale the observation)");
    if (!real.ticker?.trim()) errs.push("real.ticker is required");
    if (!Number.isFinite(Date.parse(real.asOf ?? "")) || !/T\d\d:\d\d/.test(real.asOf ?? ""))
      errs.push("real.asOf must be an ISO 8601 date and time");
    if (!real.sourceUrls?.length || !real.sourceUrls.every((u) => /^https?:\/\//.test(u)))
      errs.push("real.sourceUrls needs at least one http(s) URL");
    for (const f of ["spot", "strike", "bid", "ask", "ratePct", "divPct"]) {
      if (!real.fields?.[f]?.trim())
        errs.push(`real.fields.${f} must say where that value came from`);
    }
    if (real.raw && "days" in rec.inputs && real.raw.days !== rec.inputs.days)
      errs.push("real.raw.days must equal inputs.days");
    const arb = real.raw ? arbitrageProblems(real.raw) : ["real.raw is required"];
    errs.push(...arb);
    if (want != null && want >= 4 && !real.event?.trim())
      errs.push("a level 4 or 5 real case needs real.event naming the event");
  } else errs.push('origin must be "synthetic" or "real"');
  return errs;
}

export function validateFile(file: {
  schema?: string;
  cases?: CaseRecord[];
}): { index: number; errors: string[] }[] {
  const out: { index: number; errors: string[] }[] = [];
  if (file.schema !== SCHEMA_ID)
    out.push({ index: -1, errors: [`file.schema must be ${SCHEMA_ID}`] });
  const seen = new Set<string>();
  (file.cases ?? []).forEach((rec, index) => {
    const errors = validateRecord(rec);
    const id = `${rec.page}:${rec.caseNumber}`;
    if (seen.has(id)) errors.push(`duplicate ${id}`);
    seen.add(id);
    if (errors.length) out.push({ index, errors });
  });
  return out;
}

/** Builds a complete synthetic record for a page and case number. */
export function syntheticRecord(page: CasePageId, caseNumber: number): CaseRecord {
  const inputs = generate(page, caseNumber);
  return {
    page,
    caseNumber,
    level: levelOfCase(caseNumber),
    origin: "synthetic",
    inputs,
    target: targetsFromInputs(page, inputs, caseNumber),
    tailSigma: tailSigmaOf(page, inputs),
  };
}
