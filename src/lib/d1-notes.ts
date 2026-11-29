import { d1d2, normCdf } from "./black76.ts";

/** One-line definition of Black-76, for the main Definitions lists. */
export const BLACK76_ONE_LINER =
  "The Black–Scholes formula written in terms of the forward price F instead of spot S, so rates and dividends enter only through F and discounting.";

/**
 * Pieces of d1 = [ln(F/K) + ½σ²T] / (σ√T) at one strike.
 * Numbers must come from the same functions the Greeks panel uses.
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


/** Title of the special ATM-delta note on Greeks. */
export const ATM_DELTA_NOT_CHANCE_TITLE = "ATM delta ≈ 0.51 is not a 51% chance";

/**
 * Live numbers at K = F (and, if given, at K = S) for the ATM-delta note.
 * At K = F, d1 = ½σ√T > 0 and d2 = −½σ√T, so N(d1) > 0.5 while the
 * risk-neutral ITM chance N(d2) < 0.5. The gap grows with σ√T.
 */
export function atmForwardDeltaNote(
  forward: number,
  vol: number,
  time: number,
  carry?: { spot: number; rate: number; dividend: number },
) {
  const atF = dissectD1(forward, forward, vol, time);
  const halfVolLife = 0.5 * vol * Math.sqrt(time);
  const discountQ = carry ? Math.exp(-carry.dividend * time) : 1;
  const atSpot = carry ? dissectD1(forward, carry.spot, vol, time) : null;
  return {
    atForward: {
      d1: atF.d1,
      d2: atF.d2,
      nd1: atF.nd1,
      nd2: atF.nd2,
      volLife: atF.volLife,
      halfVolLife,
      discountQ,
      spotDelta: discountQ * atF.nd1,
    },
    atSpot:
      atSpot && carry
        ? {
            strike: carry.spot,
            d1: atSpot.d1,
            d2: atSpot.d2,
            nd1: atSpot.nd1,
            nd2: atSpot.nd2,
            logFk: atSpot.logFk,
            spotDelta: discountQ * atSpot.nd1,
          }
        : null,
  };
}
