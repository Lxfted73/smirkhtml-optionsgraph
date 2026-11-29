/** Slide is the default, so ?mode=type is the only mode stored in the address bar. */
export type IvMode = "slide" | "type";

export function modeFromSearch(search: string): IvMode {
  return new URLSearchParams(search).get("mode") === "type" ? "type" : "slide";
}

/** The search string with mode set. Other parameters, including ?case=, are kept. */
export function searchWithMode(search: string, mode: IvMode): string {
  const params = new URLSearchParams(search);
  if (mode === "type") params.set("mode", "type");
  else params.delete("mode");
  const text = params.toString();
  return text ? `?${text}` : "";
}

export type TypeGuessTone = {
  level?: number;
  caseOn?: boolean;
};

/**
 * Feedback after a Type-mode guess on the matched quantity (forward, price, delta, …).
 * L1 and L2 (case on) are coarse: direction and a bucket, no numbers.
 * L3 and up, and free practice with the case off, stay an exact signed miss.
 */
export function typeOutputMessage(
  miss: number,
  inside: boolean,
  tone: TypeGuessTone = {},
  opts: { unit: string; digits?: number; aLot: number; aBit: number },
): string {
  const digits = opts.digits ?? 2;
  const coarse = Boolean(tone.caseOn && tone.level != null && tone.level <= 2);
  const dir = miss < 0 ? "low" : "high";
  if (inside && Math.abs(miss) < 1e-12) return "Inside.";
  if (coarse) {
    if (inside) return "Inside.";
    const abs = Math.abs(miss);
    const bucket = abs > opts.aLot ? "a lot" : abs >= opts.aBit ? "a bit" : "very close";
    return `Too ${dir} — ${bucket}`;
  }
  const body = opts.unit
    ? `by ${Math.abs(miss).toFixed(digits)} ${opts.unit}`
    : `by ${Math.abs(miss).toFixed(digits)}`;
  if (inside) return `Inside. ${dir === "low" ? "Low" : "High"} ${body}`;
  return `Too ${dir} ${body}`;
}

/** Distance to the band: negative if below the low edge, positive if above the high edge, 0 if inside. */
export function missToBand(yours: number, low: number, high: number): { miss: number; inside: boolean } {
  if (yours < low) return { miss: yours - low, inside: false };
  if (yours > high) return { miss: yours - high, inside: false };
  return { miss: 0, inside: true };
}
