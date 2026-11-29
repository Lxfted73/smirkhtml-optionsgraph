import {
  DELTA_CASE,
  DELTA_HELD,
  DELTA_OPEN,
  FORWARD_CASE,
  FORWARD_HELD,
  FORWARD_OPEN,
  GREEKS_TRAVEL,
  SMILE_CASE,
  SMILE_HELD,
  SMILE_OPEN,
  IV_CASE,
  type DeltaLeverKey,
  type SmileLeverKey,
  type ForwardLeverKey,
  type PriceLevelId,
} from "./case-ranges.ts";

/**
 * One-sentence reasons shown under a lever while the case is on. Numbers are read from the same
 * travel tables the sliders and the case generators use.
 */

const t = (min: number, max: number) => `${min} and ${max}`;

/**
 * Forward: the refusal sentence under a free lever, and the reason a held lever is held.
 * Numbers are read from FORWARD_CASE and FORWARD_HELD, the same tables forwardCase samples.
 */
export function forwardWhy(level: PriceLevelId, lever: ForwardLeverKey): string {
  const range = FORWARD_CASE[level][lever];
  if (!range) {
    if (lever === "spot") {
      return `Spot is held at ${FORWARD_HELD.spot} in every Forward case. The lesson is how the other levers carry it to the forward, so those are the ones that move.`;
    }
    const value = lever === "rate" ? `${FORWARD_HELD.ratePct}%` : `${FORWARD_HELD.divPct}%`;
    const name = lever === "rate" ? "Rate" : "Dividend yield";
    return `${name} is held at ${value} at this level. A harder level frees it.`;
  }
  if (lever === "days") {
    return `A forward for tomorrow or for a year is not the quote on the page. Days stay between ${t(range.min, range.max)}.`;
  }
  if (lever === "rate") {
    return `A ${FORWARD_OPEN.rate.max}% rate is not a quote. Rate stays between ${t(range.min, range.max)}%.`;
  }
  return `A yield above ${range.max}% is not a normal stock. Dividend yield stays between ${t(range.min, range.max)}%.`;
}

/** Delta: the refusal sentence under a free lever, and the reason a held lever is held. */
export function deltaWhy(level: PriceLevelId, lever: DeltaLeverKey): string {
  const range = DELTA_CASE[level][lever];
  if (!range) {
    const value =
      lever === "days"
        ? `${DELTA_HELD.days} days`
        : lever === "vol"
          ? `${DELTA_HELD.atmPct}%`
          : `${DELTA_HELD.slope}`;
    const name = lever === "days" ? "Days" : lever === "vol" ? "ATM vol" : "α (slope)";
    return `${name} is held at ${value} at this level. A harder level frees it.`;
  }
  if (lever === "days") {
    return `This is an equity book, and its quotes live between ${t(range.min, range.max)} days, not tomorrow and not a year out.`;
  }
  if (lever === "vol") {
    return `An equity book is not asleep and not in a crisis, so ATM vol stays between ${t(range.min, range.max)}%.`;
  }
  return `A slope outside ${t(range.min, range.max)} is not a market a desk quotes. Slope stays inside that, and the open range is ${DELTA_OPEN.slope.min} to ${DELTA_OPEN.slope.max}.`;
}

/** Smile: the refusal sentence under a free lever, and the reason a held lever is held. */
export function smileWhy(level: PriceLevelId, lever: SmileLeverKey): string {
  const range = SMILE_CASE[level][lever];
  const name =
    lever === "vol"
      ? "ATM vol"
      : lever === "slope"
        ? "α (slope)"
        : lever === "days"
          ? "Days"
          : "β (curvature)";
  if (!range) {
    const value =
      lever === "vol"
        ? `${SMILE_HELD.atmPct}%`
        : lever === "slope"
          ? `${SMILE_HELD.slope}`
          : lever === "days"
            ? `${SMILE_HELD.days} days`
            : `${SMILE_HELD.convexity}`;
    return `${name} is held at ${value} at this level. A harder level frees it.`;
  }
  if (lever === "days") {
    return `A smile is quoted for a real expiry. Days stay between ${t(range.min, range.max)}. Days moves the 25-delta strikes, so it moves the 25Δ gap. It does not move the 90% skew.`;
  }
  if (lever === "vol") {
    return `A smirk quote has a normal level, not asleep and not a crisis, so ATM vol stays between ${t(range.min, range.max)}%.`;
  }
  if (lever === "slope") {
    return `This is an equity smirk, so the put wing is richer. Slope stays between ${t(range.min, range.max)}, and the open range is ${SMILE_OPEN.slope.min} to ${SMILE_OPEN.slope.max}.`;
  }
  return `Both wings can lift, but not so much that the curve is no longer a book. Convexity stays between ${t(range.min, range.max)}.`;
}

export const SMILE_PRESETS_WHY =
  "A preset sets slope and convexity together. It is not offered while either one is held or the preset sits outside the case range. Turn the case off to look at it.";

export const GREEKS_WHY = {
  strike: `You are reading around the forward, not a penny option. The strike stays between ${t(GREEKS_TRAVEL.strike.case.min, GREEKS_TRAVEL.strike.case.max)}% of the forward.`,
};

export function ivWhy(level: PriceLevelId): string {
  const range = IV_CASE[level].vol!;
  return `You are looking for the vol that makes the model price match the market price. Vol stays between ${range.min} and ${range.max}%.`;
}
