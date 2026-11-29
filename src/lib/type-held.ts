/**
 * Type mode: the numbers the case holds, listed next to the answer input so the learner can
 * compute. Only inputs. Anything typed (the learner's own answer) or solved is never listed.
 */
export type HeldVar = { key: string; label: string; value: string };

const trim = (v: number, d: number) => (Number.isInteger(v) ? String(v) : v.toFixed(d));

export const HELD_FORMAT = {
  spot: (v: number) => trim(v, 2),
  pctPerYear: (v: number) => `${v.toFixed(2)}%/yr`,
  tenor: (days: number) => `${days}d (${(days / 365).toFixed(2)} yr)`,
  vol: (v: number) => `${v.toFixed(1)}%`,
  plain: (v: number) => String(Number(v.toFixed(3))),
};

/** Drop typed and solved keys, keeping the page's order. */
export function heldForType(
  all: readonly HeldVar[],
  typedKeys: readonly string[],
  solvedKeys: readonly string[] = [],
): HeldVar[] {
  return all.filter((v) => !typedKeys.includes(v.key) && !solvedKeys.includes(v.key));
}

/** One compact line: “Held: Spot 100 · Rate 4.00%/yr · Tenor 67d (0.18 yr)”. */
export function heldLine(vars: readonly HeldVar[]): string {
  return vars.length ? `Held: ${vars.map((v) => `${v.label} ${v.value}`).join(" · ")}` : "";
}

/** The usual inputs on the case pages, in reading order. */
export function standardHeld(i: {
  spot?: number;
  ratePct?: number;
  divPct?: number;
  days?: number;
  volPct?: number;
}): HeldVar[] {
  const out: HeldVar[] = [];
  if (i.spot != null) out.push({ key: "spot", label: "Spot", value: HELD_FORMAT.spot(i.spot) });
  if (i.ratePct != null) out.push({ key: "rate", label: "Rate", value: HELD_FORMAT.pctPerYear(i.ratePct) });
  if (i.divPct != null) out.push({ key: "div", label: "Yield", value: HELD_FORMAT.pctPerYear(i.divPct) });
  if (i.days != null) out.push({ key: "days", label: "Tenor", value: HELD_FORMAT.tenor(i.days) });
  if (i.volPct != null) out.push({ key: "vol", label: "Vol", value: HELD_FORMAT.vol(i.volPct) });
  return out;
}
