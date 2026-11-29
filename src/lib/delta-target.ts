/**
 * Which delta a Delta case asks for. L1–L2 ask for deltas the snap chips name (10Δ and 25Δ puts
 * and calls), so snapping is a fair way in. L3–L5 ask only for deltas with no snap chip (15, 20,
 * 30, 35, 40), so snapping cannot shortcut the case. Puts and calls are mixed at every level.
 *
 * The answer is still a strike, K/F: the strike whose own forward delta equals the asked delta
 * (put Δ = −N(−d1), call Δ = N(d1), at that strike’s smile vol).
 */
import { d1d2, forwardPrice, normCdf, smileVol } from "./black76.ts";
import { levelOfCase } from "./case-number.ts";
import type { PriceLevelId } from "./case-ranges.ts";

export type DeltaSide = "put" | "call";
/** `delta` is the magnitude, 0 < delta < 0.5 (0.25 = “25Δ”). */
export type DeltaTarget = { side: DeltaSide; delta: number };

/** Call deltas the snap chips sit on (10/25/50/75/90). A 25Δ put is the 75Δ call strike. */
export const SNAP_CALL_DELTAS = [0.1, 0.25, 0.5, 0.75, 0.9] as const;

const both = (deltas: number[]): DeltaTarget[] =>
  deltas.flatMap((delta) => [
    { side: "put" as const, delta },
    { side: "call" as const, delta },
  ]);

/** Per-level pool. 50Δ is left out: its strike barely moves (K/F ≈ e^{σ²T/2}), so no start sits outside the band. */
export const DELTA_TARGET_POOL: Record<PriceLevelId, readonly DeltaTarget[]> = {
  1: both([0.25]),
  2: both([0.1, 0.25]),
  3: both([0.2, 0.3]),
  4: both([0.15, 0.2, 0.3, 0.35]),
  5: both([0.15, 0.2, 0.3, 0.35, 0.4]),
};

/** Levels whose cases may be shortcut by a snap chip. */
export const SNAPPABLE_LEVELS: readonly PriceLevelId[] = [1, 2];

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The Delta chart and reader span 70%–130% of F; an asked strike must sit inside with room. */
export const DELTA_TARGET_WINDOW = { min: 0.72, max: 1.28 } as const;

/**
 * Seed offset 503: its own stream, so the drawn levers (offset 3) are unchanged. `fits` lets the
 * caller skip a delta whose strike would fall off the chart for this case’s levers; the next pool
 * entry (cycling) is tried, so the pick stays deterministic.
 */
export function deltaTarget(
  caseId: number,
  ...tiers: ((t: DeltaTarget) => boolean)[]
): DeltaTarget {
  const level = levelOfCase(caseId) as PriceLevelId;
  const pool = DELTA_TARGET_POOL[level];
  const rand = rng(caseId * 1000 + 503);
  const first = Math.min(pool.length - 1, Math.floor(rand() * pool.length));
  // Try each test in order (strictest first); the first pool entry, cycling from the seeded one, that passes wins.
  for (const fits of tiers) {
    for (let i = 0; i < pool.length; i++) {
      const t = pool[(first + i) % pool.length];
      if (fits(t)) return t;
    }
  }
  return pool[first];
}

/** True when a snap chip sits on this strike (a put of Δ d is the (1 − d) call). */
export function isSnappable(t: DeltaTarget): boolean {
  const call = t.side === "call" ? t.delta : 1 - t.delta;
  return SNAP_CALL_DELTAS.some((d) => Math.abs(d - call) < 1e-9);
}

const whole = (t: DeltaTarget) => Math.round(t.delta * 100);

/** “25Δ put”, “20Δ call”. */
export function deltaTargetName(t: DeltaTarget): string {
  return `${whole(t)}Δ ${t.side}`;
}

/** Signed forward delta as text: “−0.25” for a put, “+0.20” for a call. */
export function deltaTargetSigned(t: DeltaTarget): string {
  return `${t.side === "put" ? "−" : "+"}${t.delta.toFixed(2)}`;
}

/** Signed forward delta as a number: −0.25 for a put, +0.2 for a call. */
export function deltaTargetValue(t: DeltaTarget): number {
  return t.side === "put" ? -t.delta : t.delta;
}

/**
 * Strike whose forward delta (at its own smile vol) equals the target. Bisection in log-moneyness
 * on a bracket wide enough for 10Δ wings and for a 40Δ put that sits above F at high σ√T.
 */
export function strikeForDelta(
  t: DeltaTarget,
  forward: number,
  time: number,
  atm: number,
  slope: number,
  convexity: number,
): number {
  let lo = Math.log(t.side === "put" ? 0.2 : 0.8);
  let hi = Math.log(t.side === "put" ? 1.4 : 4);
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const strike = forward * Math.exp(mid);
    const vol = smileVol(mid, atm, slope, convexity);
    const { d1 } = d1d2(forward, strike, time, vol);
    const magnitude = t.side === "put" ? normCdf(-d1) : normCdf(d1);
    // Put |Δ| rises with K; call Δ falls with K.
    const tooHigh = t.side === "put" ? magnitude > t.delta : magnitude < t.delta;
    if (tooHigh) hi = mid;
    else lo = mid;
  }
  return forward * Math.exp((lo + hi) / 2);
}

/** K/F of the asked strike, from the Delta levers (spot 100; convexity 0.35 as on the page). */
export function deltaTargetRatio(
  t: DeltaTarget,
  days: number,
  atmPct: number,
  slope: number,
  ratePct: number,
  divPct: number,
  convexity = 0.35,
): number {
  const time = days / 365;
  const forward = forwardPrice(100, ratePct / 100, divPct / 100, time);
  return strikeForDelta(t, forward, time, atmPct / 100, slope, convexity) / forward;
}

/** Goal line for the case card. Names the delta; never the strike. */
export function deltaGoalLine(t: DeltaTarget): string {
  const side =
    t.side === "put"
      ? "a lower number is further below the forward"
      : "a higher number is further above the forward";
  return `Goal: the ${t.side} with delta ${deltaTargetSigned(t)} (the ${deltaTargetName(t)}) has to sit inside the band. The band is a strike, written as K/F: the strike as a percent of the forward, so 100% would be the forward itself and ${side}.`;
}

/** Short note on snapping for the case card. */
export function deltaSnapNote(t: DeltaTarget): string {
  return isSnappable(t)
    ? `A snap chip sits on the ${deltaTargetName(t)}, so you can read its strike there.`
    : `No snap chip sits on the ${deltaTargetName(t)}. Read the curve where the ${t.side} line crosses ${deltaTargetSigned(t)}.`;
}

/** Delta page wording for a fixed-delta constraint before the case’s own delta is filled in. */
export const DELTA_FIXED_GENERIC =
  "Fixed delta: the strike to land is the one with this case’s delta, read as a share of the forward (K/F).";

/** Delta page wording for a fixed-delta constraint, for this case’s delta. */
export function deltaFixedLine(t: DeltaTarget): string {
  return `Fixed delta: the strike to land is the ${deltaTargetName(t)} (${t.side} Δ ${deltaTargetSigned(t)}), read as a share of the forward (K/F).`;
}

const LEVER_LINE: Record<PriceLevelId, string> = {
  1: "Only ATM vol moves. Days and slope are held.",
  2: "ATM vol and days move. Slope is held.",
  3: "ATM vol, days, and slope all move.",
  4: "All three move, over wider ranges. A rare but plausible setup: vol and slope sit about 2 standard deviations from normal.",
  5: "All three move over their widest case ranges. A rarer but plausible setup: vol and slope sit about 3 standard deviations from normal.",
};

/** Full task line for the Delta case card: goal for this case’s delta, what moves, and the snap note. */
export function deltaTaskLine(level: PriceLevelId, t: DeltaTarget): string {
  return `${deltaGoalLine(t)} ${LEVER_LINE[level]} ${deltaSnapNote(t)}`;
}

/** Free practice (case off) reads the classic 25Δ put. */
export const PRACTICE_DELTA_TARGET: DeltaTarget = { side: "put", delta: 0.25 };
