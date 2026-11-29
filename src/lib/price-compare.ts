/**
 * Price-page Compare: pin the current call/put curves as faded ghosts
 * so a later change in time or rate can be seen next to them.
 */
import { forwardPrice, quoteAt, smileVol } from "./black76.ts";

export const MAX_PRICE_GHOSTS = 3;
export const GHOST_DASH = ["6 4", "3 3", "8 3 2 3"] as const;
export const GHOST_OPACITY = 0.45;

export type PriceCurveParams = {
  spot: number;
  days: number;
  ratePct: number;
  divPct: number;
  atmPct: number;
  slope: number;
  convexity: number;
};

export type PriceComparePoint = { strike: number; call: number; put: number };

export type PriceGhost = {
  id: number;
  params: PriceCurveParams;
  points: PriceComparePoint[];
};

/** Same 70–130% of F, 61-point grid the live Price chart uses. */
export function priceCurvePoints(params: PriceCurveParams): PriceComparePoint[] {
  const rate = params.ratePct / 100;
  const dividend = params.divPct / 100;
  const time = Math.max(params.days, 1) / 365;
  const atm = params.atmPct / 100;
  const forward = forwardPrice(params.spot, rate, dividend, time);
  const points: PriceComparePoint[] = [];
  for (let i = 0; i <= 60; i++) {
    const moneyness = 0.7 + (0.6 * i) / 60;
    const strike = moneyness * forward;
    const vol = smileVol(Math.log(moneyness), atm, params.slope, params.convexity);
    const quote = quoteAt(forward, strike, time, rate, dividend, vol);
    points.push({
      strike: Number(strike.toFixed(2)),
      call: Number(quote.call.toFixed(3)),
      put: Number(quote.put.toFixed(3)),
    });
  }
  return points;
}

export function paramsEqual(a: PriceCurveParams, b: PriceCurveParams, eps = 1e-9): boolean {
  return (
    Math.abs(a.spot - b.spot) < eps &&
    Math.abs(a.days - b.days) < eps &&
    Math.abs(a.ratePct - b.ratePct) < eps &&
    Math.abs(a.divPct - b.divPct) < eps &&
    Math.abs(a.atmPct - b.atmPct) < eps &&
    Math.abs(a.slope - b.slope) < eps &&
    Math.abs(a.convexity - b.convexity) < eps
  );
}

export function trimParam(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(2)));
}

function diffTokens(pinned: PriceCurveParams, live: PriceCurveParams): string[] {
  const tokens: string[] = [];
  if (pinned.days !== live.days) tokens.push(`${pinned.days}d`);
  if (pinned.ratePct !== live.ratePct) tokens.push(`r=${trimParam(pinned.ratePct)}%`);
  if (pinned.divPct !== live.divPct) tokens.push(`q=${trimParam(pinned.divPct)}%`);
  if (pinned.spot !== live.spot) tokens.push(`S=${trimParam(pinned.spot)}`);
  if (pinned.atmPct !== live.atmPct) tokens.push(`σ=${trimParam(pinned.atmPct)}%`);
  if (pinned.slope !== live.slope) tokens.push(`α=${trimParam(pinned.slope)}`);
  if (pinned.convexity !== live.convexity) tokens.push(`β=${trimParam(pinned.convexity)}`);
  return tokens;
}

function summaryTokens(pinned: PriceCurveParams): string[] {
  return [`${pinned.days}d`, `r=${trimParam(pinned.ratePct)}%`];
}

/**
 * Label a pinned curve by what still differs from the live levers, e.g. "30d" or
 * "r=5%". If nothing differs, or too many things do, fall back to a short
 * days-and-rate summary of the pin itself.
 */
export function formatGhostLabel(pinned: PriceCurveParams, live: PriceCurveParams): string {
  const diffs = diffTokens(pinned, live);
  if (diffs.length >= 1 && diffs.length <= 3) return diffs.join(" · ");
  return summaryTokens(pinned).join(" · ");
}

/** Chart-end text stays short on a 402px phone; chips keep the full label. */
export function chartGhostLabel(label: string): string {
  const [first] = label.split(" · ");
  return first ?? label;
}

export function pinPriceCurve(
  ghosts: readonly PriceGhost[],
  params: PriceCurveParams,
  id: number,
): PriceGhost[] {
  if (ghosts.length >= MAX_PRICE_GHOSTS) return [...ghosts];
  if (ghosts.some((g) => paramsEqual(g.params, params))) return [...ghosts];
  return [...ghosts, { id, params, points: priceCurvePoints(params) }];
}

/**
 * Keep a chart-end label when two ghosts would sit closer than minSep in
 * price at the right edge. Earlier pins win.
 */
export function spaceGhostLabels(
  ghosts: readonly { id: number; label: string; y: number }[],
  minSep = 0.5,
): { id: number; label: string; y: number; showLabel: boolean }[] {
  const shown: number[] = [];
  return ghosts.map((g) => {
    const clash = shown.some((y) => Math.abs(g.y - y) < minSep);
    if (!clash) shown.push(g.y);
    return { ...g, showLabel: !clash };
  });
}
