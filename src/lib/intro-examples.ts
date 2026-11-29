/**
 * Worked numbers for the Intro "Go deeper" panels. Every value is computed
 * from the same Black-76 helpers the rest of the app uses.
 */
import { discount, forwardPrice, quoteAt, smileVol } from "./black76.ts";

export const INTRO_EXAMPLE = {
  spot: 100,
  ratePct: 4,
  divPct: 1.5,
  days: 90,
  volPct: 25,
  /** Equity-like teaching smile used only in the Smile & IV worked example. */
  slope: -0.45,
  convexity: 0.35,
  downStrikePct: 90,
} as const;

export type IntroSnapshot = {
  spot: number;
  rate: number;
  dividend: number;
  days: number;
  time: number;
  vol: number;
  forward: number;
  strike: number;
  df: number;
  call: number;
  put: number;
  forwardCallDelta: number;
  /** Typical one-standard-deviation move over this expiry, σ√T, as a percent. */
  moveOverLifePct: number;
  downStrike: number;
  downLogMoneyness: number;
  downVolPct: number;
};

export function introSnapshot(): IntroSnapshot {
  const spot = INTRO_EXAMPLE.spot;
  const rate = INTRO_EXAMPLE.ratePct / 100;
  const dividend = INTRO_EXAMPLE.divPct / 100;
  const days = INTRO_EXAMPLE.days;
  const time = days / 365;
  const vol = INTRO_EXAMPLE.volPct / 100;
  const forward = forwardPrice(spot, rate, dividend, time);
  const strike = forward;
  const quote = quoteAt(forward, strike, time, rate, dividend, vol);
  const downStrike = forward * (INTRO_EXAMPLE.downStrikePct / 100);
  const downLogMoneyness = Math.log(downStrike / forward);
  const downVol = smileVol(downLogMoneyness, vol, INTRO_EXAMPLE.slope, INTRO_EXAMPLE.convexity);
  return {
    spot,
    rate,
    dividend,
    days,
    time,
    vol,
    forward,
    strike,
    df: discount(rate, time),
    call: quote.call,
    put: quote.put,
    forwardCallDelta: quote.forwardCallDelta,
    moveOverLifePct: vol * Math.sqrt(time) * 100,
    downStrike,
    downLogMoneyness,
    downVolPct: downVol * 100,
  };
}

export function payoffAtExpiry(spotAtExpiry: number, strike: number, kind: "call" | "put"): number {
  return kind === "call" ? Math.max(spotAtExpiry - strike, 0) : Math.max(strike - spotAtExpiry, 0);
}
