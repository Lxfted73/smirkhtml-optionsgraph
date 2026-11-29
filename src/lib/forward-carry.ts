/**
 * Forward-page carry readout: separates the tenor (a length of time) from the rate and the
 * dividend yield (both per year). Carry over the tenor ≈ (r − q) × T; the app’s forward is
 * continuously compounded, F = S·exp((r − q)T), so the simple product is “about” and the exact
 * forward is shown next to it.
 */
import { forwardPrice } from "./black76.ts";

export type CarryInputs = { spot: number; ratePct: number; divPct: number; days: number };

export type CarryReadout = {
  /** Tenor in years, days ÷ 365. */
  years: number;
  /** r − q, percent per year. */
  netPctPerYear: number;
  /** (r − q) × T, percent over the tenor (the simple estimate). */
  approxPct: number;
  /** exp((r − q)T) − 1, percent over the tenor (what the app uses). */
  exactPct: number;
  forward: number;
};

export function carryReadout(i: CarryInputs): CarryReadout {
  const years = i.days / 365;
  const netPctPerYear = i.ratePct - i.divPct;
  const approxPct = netPctPerYear * years;
  const forward = forwardPrice(i.spot, i.ratePct / 100, i.divPct / 100, years);
  return { years, netPctPerYear, approxPct, exactPct: (Math.exp((netPctPerYear / 100) * years) - 1) * 100, forward };
}

const signed = (v: number, d: number) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;

/** Short tenor in words: “67 days = 0.18 yr”. */
export function tenorText(days: number): string {
  return `${days} days = ${(days / 365).toFixed(2)} yr`;
}

/** Live line under the Forward chart, from the current levers. */
export function carryLine(i: CarryInputs): string {
  const c = carryReadout(i);
  return `Carry over this tenor ≈ (r − q) × T = ${signed(c.netPctPerYear, 1)}%/yr × ${c.years.toFixed(2)} yr ≈ ${signed(c.approxPct, 2)}%. Exact: F = ${c.forward.toFixed(2)}.`;
}

/**
 * Case-on Type mode before a guess is in: only the known (held) numbers, symbols for the free
 * levers, and no forward, so the line cannot be read back as the answer.
 */
export function carryLineGeneral(known: { ratePct?: number; divPct?: number; days?: number }): string {
  const r = known.ratePct != null ? `${known.ratePct.toFixed(1)}%/yr` : "r";
  const q = known.divPct != null ? `${known.divPct.toFixed(1)}%/yr` : "q";
  const t = known.days != null ? `${(known.days / 365).toFixed(2)} yr` : "T";
  return `Carry over the tenor ≈ (r − q) × T = (${r} − ${q}) × ${t}. Rates are per year; the tenor says how much of a year they run.`;
}
