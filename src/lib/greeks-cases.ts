/**
 * Scored cases on the Greeks page (was Probe). Each case asks for a Greek value at the reader
 * strike, reached with the page's own levers: the reader strike (K as % of F), days, ATM vol and
 * α (slope). Every number comes from greeksAt in black76.ts, the same function the readout panel
 * uses, so the case card and the panel always agree.
 *
 * Seeds: caseNumber × 1000 + 6 (target) and + 106 (start), after Forward 1/101 … IV 5/105.
 *
 * Solvable by construction: the target is the Greek at a seeded "witness" lever set that sits on the
 * sliders' own step grid inside case travel, and the band is centred on that value. The sweep in
 * greeks-cases.test.ts walks all 50,000 numbers.
 */
import { forwardPrice, greeksAt, smileVol } from "./black76.ts";
import { levelOfCase, rollCaseNumber, type CaseLevel } from "./case-number.ts";
import { snapToGrid, type Range } from "./case-ranges.ts";
import { rng } from "./cases.ts";

export const GREEKS_TARGET_OFFSET = 6;
export const GREEKS_START_OFFSET = 106;

export type GreekMetric = "callDelta" | "putDelta" | "gamma" | "vega" | "callTheta" | "putTheta";
export type GreeksLever = "strike" | "days" | "vol" | "slope";

/** Inputs the case holds. Spot, rate, yield and β are always held; a lever not freed is held too. */
export const GREEKS_HELD = {
  spot: 100,
  ratePct: 4,
  divPct: 1.5,
  days: 45,
  atmPct: 22,
  slope: -0.45,
  convexity: 0.35,
  probePct: 100,
} as const;

/** Case travel and slider step for each lever. Strike is K as a percent of F. */
export const GREEKS_LEVER_TRAVEL: Record<GreeksLever, { range: Range; step: number }> = {
  strike: { range: { min: 80, max: 120 }, step: 0.5 },
  days: { range: { min: 7, max: 180 }, step: 1 },
  vol: { range: { min: 10, max: 50 }, step: 0.5 },
  slope: { range: { min: -0.9, max: 0 }, step: 0.01 },
};

/** Where witnesses are drawn: inside travel, away from the corners so no Greek is degenerate. */
const WITNESS: Record<GreeksLever, Range> = {
  strike: { min: 88, max: 112 },
  days: { min: 14, max: 150 },
  vol: { min: 14, max: 42 },
  slope: { min: -0.8, max: -0.1 },
};

/**
 * Free levers per level. Each level frees one more lever than the one before (L1 strike only, L4 all
 * four). L5 keeps all four and adds a constraint instead: a second Greek row that must hold too.
 */
export const GREEKS_FREE: Record<CaseLevel, GreeksLever[]> = {
  1: ["strike"],
  2: ["strike", "days"],
  3: ["strike", "days", "vol"],
  4: ["strike", "days", "vol", "slope"],
  5: ["strike", "days", "vol", "slope"],
};

/** Which Greek a level asks for. L5 asks for a delta plus one of the others. */
const METRICS: Record<CaseLevel, GreekMetric[]> = {
  1: ["callDelta", "putDelta"],
  2: ["vega"],
  3: ["callTheta", "putTheta"],
  4: ["gamma"],
  5: ["gamma", "vega", "callTheta"],
};

/** Delta bands are absolute; the rest are a share of the target with a small floor. Tighter each level. */
export const GREEKS_TOLERANCE: Record<CaseLevel, { delta: number; share: number }> = {
  1: { delta: 0.03, share: 0.08 },
  2: { delta: 0.025, share: 0.07 },
  3: { delta: 0.02, share: 0.06 },
  4: { delta: 0.015, share: 0.05 },
  5: { delta: 0.012, share: 0.04 },
};
const FLOOR: Record<GreekMetric, number> = {
  callDelta: 0,
  putDelta: 0,
  gamma: 0.0004,
  vega: 0.004,
  callTheta: 0.0008,
  putTheta: 0.0008,
};

export const GREEK_NAMES: Record<GreekMetric, string> = {
  callDelta: "Call Δ (spot)",
  putDelta: "Put Δ (spot)",
  gamma: "Γ gamma",
  vega: "ν vega per vol point",
  callTheta: "Call Θ per day",
  putTheta: "Put Θ per day",
};

export const GREEK_DIGITS: Record<GreekMetric, number> = {
  callDelta: 3,
  putDelta: 3,
  gamma: 4,
  vega: 3,
  callTheta: 4,
  putTheta: 4,
};

export type GreeksLevers = { probePct: number; days: number; atmPct: number; slope: number };

export type GreeksRow = { metric: GreekMetric; target: number; low: number; high: number };

export type GreeksCase = {
  caseId: number;
  level: CaseLevel;
  free: GreeksLever[];
  /** Every lever value, free or held. Free ones are the witness: a slider state inside every band. */
  witness: GreeksLevers;
  held: typeof GREEKS_HELD;
  rows: GreeksRow[];
};

export function rollGreeksCase(level: CaseLevel): number {
  return rollCaseNumber(level);
}

/** The Greek at these levers, computed exactly as the page's readout computes it. */
export function greekAt(metric: GreekMetric, levers: GreeksLevers): number {
  const h = GREEKS_HELD;
  const rate = h.ratePct / 100;
  const dividend = h.divPct / 100;
  const time = Math.max(levers.days, 1) / 365;
  const forward = forwardPrice(h.spot, rate, dividend, time);
  const strike = (levers.probePct / 100) * forward;
  const vol = smileVol(Math.log(strike / forward), levers.atmPct / 100, levers.slope, h.convexity);
  const g = greeksAt(h.spot, strike, time, rate, dividend, vol);
  return g[metric];
}

function onGrid(rand: () => number, lever: GreeksLever): number {
  const { range, step } = GREEKS_LEVER_TRAVEL[lever];
  const w = WITNESS[lever];
  const steps = Math.round((w.max - w.min) / step);
  return snapToGrid(w.min + Math.floor(rand() * (steps + 1)) * step, range, step);
}

function heldLevers(): GreeksLevers {
  return {
    probePct: GREEKS_HELD.probePct,
    days: GREEKS_HELD.days,
    atmPct: GREEKS_HELD.atmPct,
    slope: GREEKS_HELD.slope,
  };
}

const KEY: Record<GreeksLever, keyof GreeksLevers> = {
  strike: "probePct",
  days: "days",
  vol: "atmPct",
  slope: "slope",
};

function band(metric: GreekMetric, target: number, level: CaseLevel): GreeksRow {
  const tol = GREEKS_TOLERANCE[level];
  const half =
    metric === "callDelta" || metric === "putDelta"
      ? tol.delta
      : Math.max(tol.share * Math.abs(target), FLOOR[metric]);
  return { metric, target, low: target - half, high: target + half };
}

export function greeksCase(caseId: number): GreeksCase {
  const level = levelOfCase(caseId);
  const rand = rng(caseId * 1000 + GREEKS_TARGET_OFFSET);
  const free = GREEKS_FREE[level];
  const witness = heldLevers();
  // Always draw all four, so a level's draw does not shift when a lever is freed.
  const draws = {
    strike: onGrid(rand, "strike"),
    days: onGrid(rand, "days"),
    vol: onGrid(rand, "vol"),
    slope: onGrid(rand, "slope"),
  };
  for (const lever of free) witness[KEY[lever]] = draws[lever];
  const pool = METRICS[level];
  const metric = pool[Math.floor(rand() * pool.length)];
  const rows: GreeksRow[] = [];
  if (level === 5) {
    // The constraint: a delta row that must hold while the second Greek is hit.
    const side = rand() < 0.5 ? "callDelta" : "putDelta";
    rows.push(band(side, greekAt(side, witness), level));
  }
  rows.push(band(metric, greekAt(metric, witness), level));
  return { caseId, level, free, witness, held: GREEKS_HELD, rows };
}

export function greeksInside(c: GreeksCase, levers: GreeksLevers): boolean {
  return c.rows.every((row) => {
    const v = greekAt(row.metric, levers);
    return v >= row.low && v <= row.high;
  });
}

/**
 * Start for the free levers: seeded, on the grid, inside case travel, and outside at least one band.
 * Held levers sit at GREEKS_HELD. Tries 48 draws, then the travel corners.
 */
export function greeksStart(caseId: number): GreeksLevers {
  const c = greeksCase(caseId);
  const rand = rng(caseId * 1000 + GREEKS_START_OFFSET);
  for (let i = 0; i < 48; i++) {
    const start = { ...c.witness };
    for (const lever of c.free) {
      const { range, step } = GREEKS_LEVER_TRAVEL[lever];
      const steps = Math.round((range.max - range.min) / step);
      start[KEY[lever]] = snapToGrid(
        range.min + Math.floor(rand() * (steps + 1)) * step,
        range,
        step,
      );
    }
    if (!greeksInside(c, start)) return start;
  }
  for (const corner of [0, 1]) {
    const start = { ...c.witness };
    for (const lever of c.free) {
      const { range } = GREEKS_LEVER_TRAVEL[lever];
      start[KEY[lever]] = corner ? range.max : range.min;
    }
    if (!greeksInside(c, start)) return start;
  }
  return c.witness;
}

export function greeksTaskLine(c: GreeksCase): string {
  const names = c.rows.map((row) => GREEK_NAMES[row.metric]);
  const levers = c.free
    .map((l) => ({ strike: "the reader strike", days: "days", vol: "ATM vol", slope: "α" })[l])
    .join(", ");
  if (c.rows.length > 1) {
    return `Put ${names[1]} inside its band while ${names[0]} stays inside too. Move ${levers}.`;
  }
  return `Put ${names[0]} at the reader strike inside the band. Move ${levers}.`;
}

/** A short illustrative reason for the ask. Teaching only. */
export function greeksScenario(c: GreeksCase): string {
  const last = c.rows[c.rows.length - 1].metric;
  const why: Record<GreekMetric, string> = {
    callDelta: "A trainee is asked for a call that moves about this much per $1 in the stock.",
    putDelta:
      "A trainee is asked for a put that moves about this much per $1 in the stock (puts move the other way).",
    gamma: "A trainee is asked for an option whose delta changes by about this much per $1 move.",
    vega: "A trainee is asked for an option that gains about this many dollars per share for each vol point.",
    callTheta:
      "A trainee is asked for a call that loses about this much per share each day if nothing else moves.",
    putTheta:
      "A trainee is asked for a put that loses about this much per share each day if nothing else moves.",
  };
  return c.rows.length > 1
    ? `${why[last]} The desk also wants the delta kept where it is asked.`
    : why[last];
}

export type GreeksStep = { title: string; body: string };

/** Type-mode method. Held inputs may be named; the target and the answer levers are never printed. */
export function greeksTypeSteps(c: GreeksCase): GreeksStep[] {
  const h = GREEKS_HELD;
  const names = c.rows.map((row) => GREEK_NAMES[row.metric]).join(" and ");
  const held = [
    `S = ${h.spot}`,
    `r = ${h.ratePct}%`,
    `q = ${h.divPct}%`,
    `β = ${h.convexity}`,
    !c.free.includes("days") ? `T = ${h.days}/365` : null,
    !c.free.includes("vol") ? `σATM = ${h.atmPct}%` : null,
    !c.free.includes("slope") ? `α = ${h.slope}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return [
    {
      title: "1. Get the strike's vol",
      body: `F = S·exp((r−q)T), K = (your K/F)·F, k = ln(K/F), σ(K) = σATM + αk + βk². Held on this case: ${held}.`,
    },
    {
      title: "2. Compute d1",
      body: "d1 = [ln(F/K) + ½σ²T] / (σ√T), with σ = σ(K) and T in years (days ÷ 365).",
    },
    {
      title: `3. Compute ${names}`,
      body: "Use the formulas in Equations at the bottom: delta exp(−qT)·N(d1) (put: minus exp(−qT)·N(−d1)), gamma exp(−qT)·φ(d1)/(S·σ·√T), vega S·exp(−qT)·φ(d1)·√T/100, theta per day as listed. The target is not shown here.",
    },
    {
      title: "4. Adjust and resubmit",
      body: "Delta rises as the strike moves down (more in the money). Gamma and vega peak near the forward; vega grows with days, gamma shrinks with days and vol. Theta is most negative near the forward on short tenors and high vol.",
    },
  ];
}
