/** European option math used by Smile Lab. Volatilities are decimals. */

export function normCdf(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const t = 1 / (1 + p * Math.abs(x) / Math.SQRT2);
  const y =
    1 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) *
      t *
      Math.exp((-x * x) / 2);
  return 0.5 * (1 + sign * y);
}

export function forwardPrice(spot: number, rate: number, dividend: number, time: number): number {
  return spot * Math.exp((rate - dividend) * time);
}

export function discount(rate: number, time: number): number {
  return Math.exp(-rate * time);
}

/** Teaching smile: σ(k) = σATM + α k + β k², k = ln(K/F). */
export function smileVol(logMoneyness: number, atm: number, slope: number, convexity: number): number {
  const raw = atm + slope * logMoneyness + convexity * logMoneyness * logMoneyness;
  return Math.max(0.01, raw);
}

export function d1d2(forward: number, strike: number, time: number, vol: number): { d1: number; d2: number } {
  const volTime = vol * Math.sqrt(time);
  const d1 = (Math.log(forward / strike) + 0.5 * vol * vol * time) / volTime;
  return { d1, d2: d1 - volTime };
}

export type Quote = {
  vol: number;
  d1: number;
  d2: number;
  call: number;
  put: number;
  spotCallDelta: number;
  spotPutDelta: number;
  forwardCallDelta: number;
  forwardPutDelta: number;
};

export function quoteAt(
  forward: number,
  strike: number,
  time: number,
  rate: number,
  dividend: number,
  vol: number,
): Quote {
  const { d1, d2 } = d1d2(forward, strike, time, vol);
  const df = discount(rate, time);
  const nd1 = normCdf(d1);
  const nd2 = normCdf(d2);
  const call = df * (forward * nd1 - strike * nd2);
  const put = df * (strike * normCdf(-d2) - forward * normCdf(-d1));
  const carry = Math.exp(-dividend * time);
  return {
    vol,
    d1,
    d2,
    call,
    put,
    spotCallDelta: carry * nd1,
    spotPutDelta: carry * (nd1 - 1),
    forwardCallDelta: nd1,
    forwardPutDelta: -normCdf(-d1),
  };
}

function strikeForForwardDelta(
  target: number,
  side: "put" | "call",
  forward: number,
  time: number,
  atm: number,
  slope: number,
  convexity: number,
): number {
  let lo = forward * (side === "put" ? 0.35 : 1.001);
  let hi = forward * (side === "put" ? 0.999 : 2.2);
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    const vol = smileVol(Math.log(mid / forward), atm, slope, convexity);
    const { d1 } = d1d2(forward, mid, time, vol);
    const magnitude = side === "put" ? normCdf(-d1) : normCdf(d1);
    if (side === "put") {
      if (magnitude > target) hi = mid;
      else lo = mid;
    } else if (magnitude > target) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

export function deltaStrikes(
  forward: number,
  time: number,
  atm: number,
  slope: number,
  convexity: number,
  delta = 0.25,
): { putStrike: number; callStrike: number } {
  return {
    putStrike: strikeForForwardDelta(delta, "put", forward, time, atm, slope, convexity),
    callStrike: strikeForForwardDelta(delta, "call", forward, time, atm, slope, convexity),
  };
}

export function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

export type Greeks = {
  /** Call and put delta with respect to spot: exp(−qT)·N(d1) and exp(−qT)·(N(d1) − 1). */
  callDelta: number;
  putDelta: number;
  /** Second derivative with respect to spot. Same for the call and the put. */
  gamma: number;
  /** Price change for a 1 vol point (0.01) rise in σ. Same for the call and the put. */
  vega: number;
  /** Price change per calendar day, spot and the rest held. */
  callTheta: number;
  putTheta: number;
  /** Price change for a 1 percentage point (0.01) rise in r, spot and q held. */
  callRho: number;
  putRho: number;
};

/**
 * Black-76 Greeks at one strike, written against spot S with F = S·exp((r−q)T). Vol is the vol at
 * that strike and is held fixed while each Greek is taken (sticky strike), so none of these include
 * the smile moving. Scaled for reading: vega per vol point, theta per day, rho per 1%.
 */
export function greeksAt(
  spot: number,
  strike: number,
  time: number,
  rate: number,
  dividend: number,
  vol: number,
): Greeks {
  const forward = forwardPrice(spot, rate, dividend, time);
  const { d1, d2 } = d1d2(forward, strike, time, vol);
  const df = discount(rate, time);
  const carry = Math.exp(-dividend * time);
  const pdf = normPdf(d1);
  const root = Math.sqrt(time);
  const decay = -(spot * carry * pdf * vol) / (2 * root);
  return {
    callDelta: carry * normCdf(d1),
    putDelta: carry * (normCdf(d1) - 1),
    gamma: (carry * pdf) / (spot * vol * root),
    vega: (spot * carry * pdf * root) / 100,
    callTheta: (decay - rate * strike * df * normCdf(d2) + dividend * spot * carry * normCdf(d1)) / 365,
    putTheta: (decay + rate * strike * df * normCdf(-d2) - dividend * spot * carry * normCdf(-d1)) / 365,
    callRho: (strike * time * df * normCdf(d2)) / 100,
    putRho: (-strike * time * df * normCdf(-d2)) / 100,
  };
}
