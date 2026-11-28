import { DELTA_TRAVEL, FORWARD_TRAVEL, PROBE_TRAVEL, SMILE_TRAVEL } from "./case-ranges.ts";

/**
 * One-sentence reasons shown under a lever while the case is on. Numbers are read from the same
 * travel tables the sliders and the case generators use.
 */

const t = (min: number, max: number) => `${min} and ${max}`;

export const FORWARD_WHY = {
  spot: `The forward is a financing identity, and a ${FORWARD_TRAVEL.spot.open.max} stock is not a quote a desk would show. Spot stays between ${t(FORWARD_TRAVEL.spot.case.min, FORWARD_TRAVEL.spot.case.max)}.`,
  rate: `A ${FORWARD_TRAVEL.rate.open.max}% rate is not a quote. Rate stays between ${t(FORWARD_TRAVEL.rate.case.min, FORWARD_TRAVEL.rate.case.max)}%.`,
  div: `A yield above ${FORWARD_TRAVEL.div.case.max}% is not a normal stock. Dividend yield stays between ${t(FORWARD_TRAVEL.div.case.min, FORWARD_TRAVEL.div.case.max)}%.`,
  days: `A forward for tomorrow or for a year is not the quote on the page. Days stay between ${t(FORWARD_TRAVEL.days.case.min, FORWARD_TRAVEL.days.case.max)}.`,
};

export const DELTA_WHY = {
  days: `This is an equity book, and its quotes live between ${t(DELTA_TRAVEL.days.case.min, DELTA_TRAVEL.days.case.max)} days, not tomorrow and not a year out.`,
  vol: `An equity book is not asleep and not in a crisis, so ATM vol stays between ${DELTA_TRAVEL.vol.case.min}% and ${DELTA_TRAVEL.vol.case.max}%.`,
  slope: `This is an equity book, so downside is richer. Slope stays between ${DELTA_TRAVEL.slope.case.min} and ${DELTA_TRAVEL.slope.case.max}, and a positive slope is a different market.`,
};

export const SMILE_WHY = {
  vol: `A smirk quote has a normal level, not asleep and not a crisis, so ATM vol stays between ${SMILE_TRAVEL.vol.case.min}% and ${SMILE_TRAVEL.vol.case.max}%.`,
  slope: `This is an equity smirk, so the put wing is richer. Slope stays between ${SMILE_TRAVEL.slope.case.min} and ${SMILE_TRAVEL.slope.case.max}, not a smile that lifts the call wing.`,
  convexity: `Both wings can lift a little, but not so much that the curve is no longer a book. Convexity stays between ${SMILE_TRAVEL.convexity.case.min} and ${SMILE_TRAVEL.convexity.case.max}.`,
  presets: "This preset sits outside the case range. Turn the case off to look at it.",
};

export const PROBE_WHY = {
  strike: `You are reading around the forward, not a penny option. The strike stays between ${t(PROBE_TRAVEL.strike.case.min, PROBE_TRAVEL.strike.case.max)}% of the forward.`,
};
