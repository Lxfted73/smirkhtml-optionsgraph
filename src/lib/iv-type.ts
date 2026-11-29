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

/**
 * Signed miss in plain words. The dollar figure is the absolute price gap.
 * When the guess is already inside the band, the sentence starts with "Inside."
 */
export function ivGuessMessage(miss: IvGuessMiss, inside: boolean): string {
  const vol = Math.abs(miss.volPts);
  const dollars = Math.abs(miss.price);
  if (inside && vol < 0.05) return "Inside.";
  const dir = miss.volPts < 0 || (miss.volPts === 0 && miss.price < 0) ? "low" : "high";
  const body = `by ${vol.toFixed(1)} vol pts ($${dollars.toFixed(2)})`;
  if (inside) return `Inside. ${dir === "low" ? "Low" : "High"} ${body}`;
  return `Too ${dir} ${body}`;
}
