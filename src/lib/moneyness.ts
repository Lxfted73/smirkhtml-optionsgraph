/**
 * At / in / out of the money, versus the forward. This app treats ATM as K = F.
 * Also: parity, intrinsic vs time value, deep / near moneyness, and K/F vs ln(K/F).
 */
export const MONEYNESS_DEF_ID = "def-moneyness";
export const PARITY_DEF_ID = "def-parity";
export const INTRINSIC_DEF_ID = "def-intrinsic";
export const LOG_MONEYNESS_DEF_ID = "def-log-moneyness";

export const MONEYNESS_TITLE = "At, in, and out of the money";

/** Short line for pages that point at the full Price definition. */
export const MONEYNESS_ONE_LINER =
  "ATM means the strike K equals the forward F. A call is in the money when K is below F and out of the money when K is above F; a put is the other way around. Some desks compare K to the spot S; this app uses the forward.";

/** For Delta and later pages only. Not used on Forward or on the main Price intro sentence. */
export const DELTA_MONEYNESS_PROXY_NOTE =
  "Desks often use delta as a moneyness proxy: a 25-delta put is a downside strike, a 25-delta call is an upside strike, and 50-delta sits close to — but a little above — the forward. Delta already folds in time and vol, which K/F does not.";

/**
 * Teaching example for parity, computed from the Black-76 identity, not a live quote.
 * F = $100, K = $90, r = 4%, T = 30/365.
 */
export const PARITY_EXAMPLE = {
  forward: 100,
  strike: 90,
  rate: 0.04,
  days: 30,
} as const;

export function discountFactor(rate: number, timeYears: number): number {
  return Math.exp(-rate * timeYears);
}

/** Black-76 put-call parity: C − P = e^{−rT}(F − K). */
export function parityGap(forward: number, strike: number, rate: number, timeYears: number): number {
  return discountFactor(rate, timeYears) * (forward - strike);
}

export const PARITY_EXAMPLE_GAP = parityGap(
  PARITY_EXAMPLE.forward,
  PARITY_EXAMPLE.strike,
  PARITY_EXAMPLE.rate,
  PARITY_EXAMPLE.days / 365,
);

export const PARITY_ONE_LINER = `Put-call parity in Black-76 is C − P = e^{−rT}(F − K). The gap between a call and a put at the same strike is the discounted difference between the forward and the strike; it does not depend on vol. For a teaching example with F = $100, K = $90, r = 4%, and 30 days, that gap is $${PARITY_EXAMPLE_GAP.toFixed(2)}.`;

export const INTRINSIC_ONE_LINER =
  "Intrinsic value is what the option would be worth if it settled now against the forward: e^{−rT} max(F − K, 0) for a call and e^{−rT} max(K − F, 0) for a put. The rest of the fee is time value, also called extrinsic value — the amount paid for the chance the option finishes even better.";

export const DEEP_MONEYNESS_ONE_LINER =
  "As a teaching rule of thumb, a call is deep in the money when K is about 10% or more below F (K/F ≤ 0.90), and deep out of the money when K is about 10% or more above F (K/F ≥ 1.10). A put flips those sides. Near the money means K is close to F, roughly within a few percent. Deep in-the-money options behave almost like the underlying; deep out-of-the-money options need a large move to pay off.";

export const LOG_MONEYNESS_ONE_LINER =
  "Moneyness can be written as the ratio K/F, or as log-moneyness k = ln(K/F). The smile page uses that k in σ(k) = σATM + α·k + β·k², and the IV page reads one vol at one k. ATM is k = 0. Negative k is a downside strike; positive k is an upside strike.";

export const MONEYNESS_PARAGRAPHS = [
  "At the money (ATM) means the strike K equals the forward F. That is this app’s convention: ATM is K = F, not necessarily K equal to the spot price S. S and F differ when the rate and the dividend don’t cancel, so a strike equal to today’s stock price can sit a little in or out of the money versus the forward.",
  "In and out of the money flip for calls and puts. A call is in the money (ITM) when K is below F — you would rather buy at that strike than at the forward — and out of the money (OTM) when K is above F. A put is in the money when K is above F, and out of the money when K is below F.",
  "For example, if F is $100, a call struck at $100 is at the money. A call struck at $90 is in the money by $10, and the $90 put is out of the money. A call struck at $110 is out of the money, and the $110 put is in the money by $10. Those $10 gaps are the forward intrinsic values before discounting; the option’s price is usually larger because there is still time left.",
] as const;

export type MoneynessSide = "ATM" | "ITM" | "OTM";

export function callMoneyness(strike: number, forward: number, rel = 1e-6): MoneynessSide {
  if (!(forward > 0) || !Number.isFinite(strike) || !Number.isFinite(forward)) return "ATM";
  if (Math.abs(strike / forward - 1) <= rel) return "ATM";
  return strike < forward ? "ITM" : "OTM";
}

export function putMoneyness(strike: number, forward: number, rel = 1e-6): MoneynessSide {
  const call = callMoneyness(strike, forward, rel);
  if (call === "ATM") return "ATM";
  return call === "ITM" ? "OTM" : "ITM";
}

/** Teaching bands for deep / near, as a ratio of K to F. Not a market standard. */
export function deepness(strike: number, forward: number): "deep-itm" | "itm" | "near" | "otm" | "deep-otm" | "atm" {
  if (!(forward > 0)) return "atm";
  const m = strike / forward;
  if (Math.abs(m - 1) <= 1e-6) return "atm";
  if (m >= 0.97 && m <= 1.03) return "near";
  if (m <= 0.9) return "deep-itm"; // for a call; callers should flip for puts
  if (m >= 1.1) return "deep-otm";
  return m < 1 ? "itm" : "otm";
}

export function moneynessCaption(strike: number, forward: number): string {
  const call = callMoneyness(strike, forward);
  if (call === "ATM") return "K equals F, so both the call and the put are at the money.";
  const band = deepness(strike, forward);
  if (band === "near") {
    return "This strike is near the money. The call is slightly " +
      (call === "ITM" ? "in" : "out") +
      " of the money, and the put is the other way, versus the forward.";
  }
  if (call === "ITM") {
    return band === "deep-itm"
      ? "This call is deep in the money, and the put is deep out of the money, versus the forward."
      : "This call is in the money, and the put is out of the money, versus the forward.";
  }
  return band === "deep-otm"
    ? "This call is deep out of the money, and the put is deep in the money, versus the forward."
    : "This call is out of the money, and the put is in the money, versus the forward.";
}

export function logMoneyness(strike: number, forward: number): number {
  return Math.log(strike / forward);
}
