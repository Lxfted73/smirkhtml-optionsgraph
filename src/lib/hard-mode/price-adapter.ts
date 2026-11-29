import { priceSolveSpec } from "../case-solvable.ts";
import type { HardAdapter, HardLevel } from "./types.ts";

/** Story event per Price lever, used when the twist locks it. Educational framing; no market data. */
const PRICE_TWIST: Record<string, string> = {
  days: "The client won't change the tenor.",
  vol: "Risk has fixed the vol the desk may quote.",
  spot: "The underlying just closed, so the desk marks it where it is.",
  rate: "Treasury fixed today's funding rate.",
  div: "The yield has been announced and is final.",
};

/** Price lever keys (hard-mode state) → the page's store fields. */
export const PRICE_HARD_KEYS = ["spot", "vol", "days", "rate", "div"] as const;

/**
 * Price's hard-mode adapter, built on the same SolveSpec the solvability sweep uses, so hard mode and
 * the sweep can never disagree about which levers are free, their travel, or the read.
 * `labels` are the page's current story nouns (short form), so messages follow the chosen story.
 */
export function priceHardAdapter(
  caseId: number,
  labels: Record<string, string> = {},
): HardAdapter | null {
  const spec = priceSolveSpec(caseId);
  if (spec.level < 4) return null;
  const row = spec.rows[0]!;
  const label = (key: string) => labels[key] ?? key;
  const fmt = (key: string, v: number) =>
    key === "days"
      ? `${v} days`
      : key === "spot"
        ? v.toFixed(0)
        : `${v.toFixed(key === "vol" ? 1 : 2)}%`;
  return {
    page: "price",
    caseId,
    level: spec.level as HardLevel,
    levers: spec.free.map((l) => ({
      key: l.key,
      label: label(l.key),
      min: l.range.min,
      max: l.range.max,
      step: l.step,
    })),
    start: { ...spec.start },
    read: (s) => spec.read(s)[0]!,
    band: () => ({ low: row.low, high: row.high }),
    timeKey: "days",
    twistLine: (key, value) =>
      `${PRICE_TWIST[key] ?? "The story just locked a lever."} ${label(key)} is locked at ${value}. Finish with another free lever.`,
    formatLever: fmt,
    formatRead: (v) => v.toFixed(2),
  };
}
