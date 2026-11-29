/**
 * Inspection-strike snap points on the Delta page. These are readout strikes
 * (K as a percent of F), not the case levers (days, ATM vol, slope).
 *
 * Call deltas 10, 25, 50, 75 and 90 are unique strikes. A 25Δ call is the same
 * strike as a 75Δ put, because put forward delta = call forward delta − 1.
 * ATM (K = F) is a separate point: it is not exactly 50Δ.
 */
import { d1d2, deltaStrikes, normCdf, smileVol } from "./black76.ts";
import { GREEKS_TRAVEL } from "./case-ranges.ts";

export const CALL_DELTAS = [0.1, 0.25, 0.5, 0.75, 0.9] as const;

export const SNAP_RANGE = GREEKS_TRAVEL.strike.open; // 70–130% of F, same as the chart domain

/** Default snap window, in points of K/F percent (so 2 means ±2% of F). */
export const SNAP_TOLERANCE_PCT = 2;

export type DeltaSnapInputs = {
  forward: number;
  time: number;
  atm: number;
  slope: number;
  convexity: number;
};

export type DeltaSnapTarget = {
  id: string;
  /**
   * Signed chip label, named for the out-of-the-money side: "25Δ put (−25)" below the
   * forward, "25Δ call (+25)" above it, or "ATM".
   */
  label: string;
  /** Short chart tick: "25ΔP", "25ΔC", or "ATM" (same style as the Smile markers). */
  tick: string;
  /** Call forward delta at this strike, or null for ATM. */
  callDelta: number | null;
  /** Put forward delta at this strike, or null for ATM. */
  putDelta: number | null;
  strike: number;
  /** K as a percent of F. */
  probePct: number;
};

/**
 * Strike where forward call delta is `target`, searching both sides of F.
 * (The existing 25Δ call solver only looks above the forward, so it cannot
 * find 75Δ or 90Δ calls.)
 */
export function strikeForCallDelta(target: number, input: DeltaSnapInputs): number {
  const { forward, time, atm, slope, convexity } = input;
  let lo = forward * 0.35;
  let hi = forward * 2.2;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    const vol = smileVol(Math.log(mid / forward), atm, slope, convexity);
    const { d1 } = d1d2(forward, mid, time, vol);
    const nd1 = normCdf(d1);
    if (nd1 > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Names for a call-delta snap strike. Forward put delta = call delta − 1, so the strike with
 * call Δ 0.75 is the put with Δ −0.25: below the forward it is named as that put. Call Δ 0.5
 * and under are named as calls (50Δ is also the −50 put; the call name is kept).
 */
export function snapNames(callDelta: number): { label: string; tick: string; side: "put" | "call" } {
  if (callDelta > 0.5) {
    const n = Math.round((1 - callDelta) * 100);
    return { label: `${n}Δ put (−${n})`, tick: `${n}ΔP`, side: "put" };
  }
  const n = Math.round(callDelta * 100);
  return { label: `${n}Δ call (+${n})`, tick: `${n}ΔC`, side: "call" };
}

/** Chip label from a snap id, for chips whose strike is off the chart. */
export function snapLabelOfId(id: string): string {
  if (id === "atm") return "ATM";
  const n = Number(id.replace("call-", ""));
  return Number.isFinite(n) ? snapNames(n / 100).label : id;
}

export function inSnapRange(probePct: number): boolean {
  return probePct >= SNAP_RANGE.min && probePct <= SNAP_RANGE.max;
}

export function deltaSnapTargets(input: DeltaSnapInputs): DeltaSnapTarget[] {
  const { forward } = input;
  const targets: DeltaSnapTarget[] = CALL_DELTAS.map((callDelta) => {
    const strike = strikeForCallDelta(callDelta, input);
    const probePct = (strike / forward) * 100;
    return {
      id: `call-${Math.round(callDelta * 100)}`,
      label: snapNames(callDelta).label,
      tick: snapNames(callDelta).tick,
      callDelta,
      putDelta: callDelta - 1,
      strike,
      probePct,
    };
  });
  targets.push({
    id: "atm",
    label: "ATM",
    tick: "ATM",
    callDelta: null,
    putDelta: null,
    strike: forward,
    probePct: 100,
  });
  return targets.sort((a, b) => a.probePct - b.probePct);
}

/** Targets that sit on the chart / probe slider (70–130% of F). */
export function visibleSnapTargets(input: DeltaSnapInputs): DeltaSnapTarget[] {
  return deltaSnapTargets(input).filter((t) => inSnapRange(t.probePct));
}

/**
 * Snap a typed or dragged K/F percent onto the nearest visible target when
 * it is inside the (possibly tightened) window. The window is at most
 * SNAP_TOLERANCE_PCT, and shrinks if two targets are closer than twice that.
 */
export function snapProbePct(
  rawPct: number,
  targets: readonly DeltaSnapTarget[],
  enabled: boolean,
): { probePct: number; target: DeltaSnapTarget | null } {
  const clipped = Math.min(SNAP_RANGE.max, Math.max(SNAP_RANGE.min, rawPct));
  if (!enabled || targets.length === 0) return { probePct: clipped, target: null };
  let nearest: DeltaSnapTarget | null = null;
  let best = Infinity;
  for (const t of targets) {
    const d = Math.abs(t.probePct - clipped);
    if (d < best) {
      best = d;
      nearest = t;
    }
  }
  if (!nearest) return { probePct: clipped, target: null };
  let minGap = Infinity;
  const sorted = [...targets].sort((a, b) => a.probePct - b.probePct);
  for (let i = 1; i < sorted.length; i++) {
    minGap = Math.min(minGap, sorted[i]!.probePct - sorted[i - 1]!.probePct);
  }
  const window = Number.isFinite(minGap)
    ? Math.min(SNAP_TOLERANCE_PCT, minGap / 2)
    : SNAP_TOLERANCE_PCT;
  if (best < window) return { probePct: nearest.probePct, target: nearest };
  return { probePct: clipped, target: null };
}

/** Tight check used to light up a chip: already on that target. */
export function isOnTarget(probePct: number, target: DeltaSnapTarget, eps = 0.05): boolean {
  return Math.abs(probePct - target.probePct) <= eps;
}

/** The 25Δ put strike should match the 75Δ call strike (same N(d1)). */
export function putCallDeltaIdentityHolds(
  input: DeltaSnapInputs,
  delta = 0.25,
  atol = 1e-6,
): boolean {
  const put = deltaStrikes(
    input.forward,
    input.time,
    input.atm,
    input.slope,
    input.convexity,
    delta,
  ).putStrike;
  const call = strikeForCallDelta(1 - delta, input);
  return Math.abs(put - call) <= atol * input.forward;
}

/** Keep only targets that sit inside the current strike slider travel. */
export function snapTargetsInRange(
  targets: readonly DeltaSnapTarget[],
  range: { min: number; max: number },
): DeltaSnapTarget[] {
  return targets.filter((t) => t.probePct >= range.min && t.probePct <= range.max);
}

/**
 * True when a 3-decimal spot-delta readout would not match the forward-delta
 * tick (e.g. 25Δ shows 0.247 because the Greeks Delta row is e^{−qT}·N(d1)).
 */
export function displayedSpotDeltaDiffers(
  spotDelta: number,
  forwardDelta: number,
  digits = 3,
): boolean {
  return Number(spotDelta.toFixed(digits)) !== Number(forwardDelta.toFixed(digits));
}

/**
 * Markers for the Smile page: the 90% skew point (K = 0.90×F, same k = ln(0.9)
 * used in the 90% skew read) and the 25-delta put and call strikes (the same
 * deltaStrikes solver used for the 25Δ gap).
 */
export type SmileReadMarker = {
  id: "skew-90" | "put-25" | "call-25";
  label: "90%" | "25ΔP" | "25ΔC";
  strike: number;
  volPct: number;
};

export function smileReadMarkers(input: DeltaSnapInputs): SmileReadMarker[] {
  const { forward, time, atm, slope, convexity } = input;
  const marks = deltaStrikes(forward, time, atm, slope, convexity, 0.25);
  const volAt = (strike: number) =>
    smileVol(Math.log(strike / forward), atm, slope, convexity) * 100;
  return [
    { id: "skew-90", label: "90%", strike: 0.9 * forward, volPct: volAt(0.9 * forward) },
    { id: "put-25", label: "25ΔP", strike: marks.putStrike, volPct: volAt(marks.putStrike) },
    { id: "call-25", label: "25ΔC", strike: marks.callStrike, volPct: volAt(marks.callStrike) },
  ];
}

/**
 * Hide a label when two markers sit closer than about one label width (4% of F)
 * on a 402px smile chart. Priority: 90%, then 25ΔP, then 25ΔC. Dots always stay.
 */
export function spaceSmileMarkerLabels(
  markers: readonly SmileReadMarker[],
  forward: number,
  minSepShare = 0.04,
): (SmileReadMarker & { showLabel: boolean })[] {
  const minSep = minSepShare * forward;
  const shown: number[] = [];
  const priority = ["skew-90", "put-25", "call-25"];
  const showById = new Map<string, boolean>();
  for (const id of priority) {
    const m = markers.find((item) => item.id === id);
    if (!m) continue;
    const clash = shown.some((x) => Math.abs(m.strike - x) < minSep);
    showById.set(id, !clash);
    if (!clash) shown.push(m.strike);
  }
  return markers.map((m) => ({ ...m, showLabel: showById.get(m.id) === true }));
}
