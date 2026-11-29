import { d1d2, normCdf } from "./black76.ts";

/** One-line definition of Black-76, for the main Definitions lists. */
export const BLACK76_ONE_LINER =
  "The Black–Scholes formula written in terms of the forward price F instead of spot S, so rates and dividends enter only through F and discounting.";

/**
 * Pieces of d1 = [ln(F/K) + ½σ²T] / (σ√T) at one strike.
 * Numbers must come from the same functions the Probe panel uses.
 */
export function dissectD1(forward: number, strike: number, vol: number, time: number) {
  const { d1, d2 } = d1d2(forward, strike, time, vol);
  const logFk = Math.log(forward / strike);
  const halfVar = 0.5 * vol * vol * time;
  const volLife = vol * Math.sqrt(time);
  return {
    logFk,
    halfVar,
    volLife,
    d1,
    d2,
    nd1: normCdf(d1),
    nd2: normCdf(d2),
  };
}
