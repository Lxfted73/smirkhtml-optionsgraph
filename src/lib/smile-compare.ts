/**
 * Smile-page Compare (free practice only): pin the current vol curve as a faded ghost, then
 * reshape the live curve next to it, e.g. a calm flat line against a crash-fear skew.
 * Reuses Price Compare's dash patterns, opacity and number trimming.
 */
import { smileVol } from "./black76.ts";
import { GHOST_DASH, GHOST_OPACITY, trimParam } from "./price-compare.ts";

export { GHOST_DASH, GHOST_OPACITY };
export const MAX_SMILE_GHOSTS = 3;

export type SmileCurveParams = { atmPct: number; slope: number; convexity: number };
export type SmileGhost = { id: number; params: SmileCurveParams; iv: number[] };

/** Same 70–130% of F, 61-point grid as the live Smile chart, in vol percent. */
export function smileCurveIv(params: SmileCurveParams): number[] {
  const out: number[] = [];
  for (let i = 0; i <= 60; i++) {
    const moneyness = 0.7 + (0.6 * i) / 60;
    out.push(Number((smileVol(Math.log(moneyness), params.atmPct / 100, params.slope, params.convexity) * 100).toFixed(2)));
  }
  return out;
}

const same = (a: SmileCurveParams, b: SmileCurveParams) =>
  Math.abs(a.atmPct - b.atmPct) < 1e-9 && Math.abs(a.slope - b.slope) < 1e-9 && Math.abs(a.convexity - b.convexity) < 1e-9;

export function pinSmileCurve(ghosts: readonly SmileGhost[], params: SmileCurveParams, id: number): SmileGhost[] {
  if (ghosts.length >= MAX_SMILE_GHOSTS || ghosts.some((g) => same(g.params, params))) return [...ghosts];
  return [...ghosts, { id, params: { ...params }, iv: smileCurveIv(params) }];
}

/** Label a pin by what differs from the live curve, or by its full shape if nothing does. */
export function smileGhostLabel(pinned: SmileCurveParams, live: SmileCurveParams): string {
  const all = [`ATM ${trimParam(pinned.atmPct)}%`, `α ${trimParam(pinned.slope)}`, `β ${trimParam(pinned.convexity)}`];
  const diff = [
    pinned.atmPct !== live.atmPct ? all[0] : null,
    pinned.slope !== live.slope ? all[1] : null,
    pinned.convexity !== live.convexity ? all[2] : null,
  ].filter((t): t is string => Boolean(t));
  return (diff.length ? diff : all).join(" · ");
}
