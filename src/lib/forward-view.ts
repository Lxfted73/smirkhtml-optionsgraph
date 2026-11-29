/** Forward page helpers that are plain logic: chart zoom and the per-case task line. */
import { FORWARD_CASE, type ForwardLeverKey, type PriceLevelId } from "./case-ranges.ts";

/**
 * Y domain for the Forward chart. Keeps spot, the curve and the band in view with padding, so a
 * narrow band reads as a strip rather than filling the plot (it used to snap to 0.1 and could
 * become the whole chart when F ≈ S).
 */
export function forwardYDomain(
  curve: { min: number; max: number },
  spot: number,
  band?: { low: number; high: number },
): [number, number] {
  const lo = Math.min(curve.min, spot, band?.low ?? Infinity);
  const hi = Math.max(curve.max, spot, band?.high ?? -Infinity);
  const pad = Math.max(0.5, (hi - lo) * 0.25);
  return [Math.floor((lo - pad) * 10) / 10, Math.ceil((hi + pad) * 10) / 10];
}

export type ForwardLever = "spot" | "days" | "rate" | "div";

const NAME: Record<ForwardLever, string> = { spot: "spot", days: "days", rate: "rate", div: "dividend yield" };
const ORDER: ForwardLever[] = ["days", "rate", "div", "spot"];

function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * What moves and what is held, from the live case (constraints can free the dividend and hold
 * days, as futures cases do), instead of a fixed sentence per level.
 */
export function forwardTaskLine(level: number, free: readonly ForwardLever[]): string {
  const moving = ORDER.filter((k) => free.includes(k)).map((k) => NAME[k]);
  const held = ORDER.filter((k) => !free.includes(k)).map((k) => NAME[k]);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  let line = `${cap(list(moving))} ${moving.length === 1 ? "moves" : "move"}.`;
  if (held.length) line += ` ${cap(list(held))} ${held.length === 1 ? "is" : "are"} held.`;
  if (level === 4)
    line += " Rate and dividend step by 0.01 points and the window is tighter. A rare but plausible setup: about 2 standard deviations from normal.";
  if (level === 5)
    line += " Rate and dividend step by 0.01 points and the window is the tightest. A rarer but plausible setup: about 3 standard deviations from normal.";
  return line;
}


/** Is a Forward lever held by the live case (level holds plus constraint holds, futures free the dividend)? */
export function forwardHeldByCase(
  level: PriceLevelId,
  live: { freeDiv?: boolean; extraHoldKeys: readonly string[] },
  key: ForwardLeverKey,
): boolean {
  if (live.freeDiv && key === "div") return false;
  if (live.extraHoldKeys.includes(key)) return true;
  return !FORWARD_CASE[level][key];
}
