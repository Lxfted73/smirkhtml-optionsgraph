/**
 * Pinned target line for the chart dock: which read the case asks for, its band, and your live value,
 * on one compact line so it stays visible while you scroll the levers (Greeks, Book).
 * Hidden-band cases (Book answer cases) never show the band or which way to move.
 */
import { GREEK_DIGITS, type GreekMetric, type GreeksRow } from "./greeks-cases.ts";

export type DockState = "in" | "up" | "down" | "none";
export type DockPart = { name: string; band: string | null; now: string; state: DockState };

/** Short names that fit one line at 402px (the case card keeps the long names). */
export const GREEK_SHORT: Record<GreekMetric, string> = {
  callDelta: "Call Δ",
  putDelta: "Put Δ",
  gamma: "Γ",
  vega: "Vega",
  callTheta: "Call Θ/day",
  putTheta: "Put Θ/day",
};

export function dockPart(input: {
  name: string;
  value: number | null;
  low: number;
  high: number;
  format: (v: number) => string;
  hideBand?: boolean;
  /** For hidden bands: whether the last checked answer was inside (only then a ✓ shows). */
  checkedInside?: boolean;
}): DockPart {
  const { name, value, low, high, format } = input;
  const now = value == null || !Number.isFinite(value) ? "—" : format(value);
  if (input.hideBand) {
    return { name, band: null, now, state: input.checkedInside && value != null ? "in" : "none" };
  }
  const band = `${format(low)}…${format(high)}`;
  if (value == null || !Number.isFinite(value)) return { name, band, now, state: "none" };
  const state: DockState = value < low ? "up" : value > high ? "down" : "in";
  return { name, band, now, state };
}

/** Greeks: one part per target row (two at L5). `value(metric)` is the live read; null while a Type guess is pending. */
export function greeksDockParts(
  rows: readonly GreeksRow[],
  value: (m: GreekMetric) => number | null,
): DockPart[] {
  return rows.map((row) =>
    dockPart({
      name: GREEK_SHORT[row.metric],
      value: value(row.metric),
      low: row.low,
      high: row.high,
      format: (v) => v.toFixed(GREEK_DIGITS[row.metric]),
    }),
  );
}

export const DOCK_MARK: Record<DockState, string> = { in: "✓", up: "↑", down: "↓", none: "" };
export const DOCK_MARK_LABEL: Record<DockState, string> = {
  in: "inside",
  up: "below the band, move it up",
  down: "above the band, move it down",
  none: "",
};

/** Plain text of the line (also the aria-label). */
export function dockLineText(parts: readonly DockPart[]): string {
  return (
    "Target: " +
    parts
      .map((p) => {
        const band = p.band ? ` band ${p.band.replace("…", " to ")}` : " (band hidden)";
        const mark = DOCK_MARK_LABEL[p.state] ? `, ${DOCK_MARK_LABEL[p.state]}` : "";
        return `${p.name}${band}, now ${p.now}${mark}`;
      })
      .join("; ")
  );
}
