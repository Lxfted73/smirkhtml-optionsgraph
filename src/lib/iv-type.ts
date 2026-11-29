/**
 * Type mode on the Implied Vol page: guess vol by typing, and read mode from the URL.
 * Slide is the default, so ?mode=type is the only mode stored in the address bar.
 */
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

export type IvGuessMiss = {
  /** Guessed vol minus the hidden true vol, in vol points (25.0 minus 22.0 is +3). */
  volPts: number;
  /** Model call price minus the market call price, in dollars. */
  price: number;
};

export function ivGuessMiss(
  guessVolPct: number,
  trueVolPct: number,
  modelPrice: number,
  marketPrice: number,
): IvGuessMiss {
  return {
    volPts: guessVolPct - trueVolPct,
    price: modelPrice - marketPrice,
  };
}

export type IvGuessTone = {
  /** Case on at L1 or L2: coarse direction + bucket, no numbers. Otherwise exact. */
  level?: number;
  caseOn?: boolean;
};

function missDirection(miss: IvGuessMiss): "low" | "high" {
  return miss.volPts < 0 || (miss.volPts === 0 && miss.price < 0) ? "low" : "high";
}

/** L1/L2 only: no figures, just direction and how far. */
export function ivCoarseMessage(miss: IvGuessMiss, inside: boolean): string {
  if (inside) return "Inside.";
  const dir = missDirection(miss) === "low" ? "Too low" : "Too high";
  const vol = Math.abs(miss.volPts);
  const bucket = vol > 5 ? "a lot" : vol >= 1 ? "a bit" : "very close";
  return `${dir} — ${bucket}`;
}

/**
 * Feedback after a Type-mode guess.
 * L1 and L2 (case on) are coarse: direction and a bucket, no numbers.
 * L3 and up, and free practice with the case off, stay an exact signed miss.
 * When the guess is already inside the band, the sentence starts with "Inside."
 */
export function ivGuessMessage(miss: IvGuessMiss, inside: boolean, tone: IvGuessTone = {}): string {
  const coarse = Boolean(tone.caseOn && tone.level != null && tone.level <= 2);
  if (coarse) return ivCoarseMessage(miss, inside);
  const vol = Math.abs(miss.volPts);
  const dollars = Math.abs(miss.price);
  if (inside && vol < 0.05) return "Inside.";
  const dir = missDirection(miss);
  const body = `by ${vol.toFixed(1)} vol pts ($${dollars.toFixed(2)})`;
  if (inside) return `Inside. ${dir === "low" ? "Low" : "High"} ${body}`;
  return `Too ${dir} ${body}`;
}
