/**
 * Teaching book and identities for the Strategies page.
 * Every premium and delta is computed from Black-76, not invented.
 * Numbers are illustrative, not a market quote and not advice.
 */
import { forwardPrice, greeksAt, quoteAt } from "./black76.ts";

export const STRATEGIES_EXAMPLE = {
  spot: 100,
  ratePct: 4,
  divPct: 1.5,
  days: 30,
  volPct: 22,
  putStrike: 95,
  callStrike: 105,
  shares: 100,
} as const;

export const STRATEGY_IDS = ["protective-put", "covered-call", "collar"] as const;
export type StrategyId = (typeof STRATEGY_IDS)[number];

export const STRATEGY_SECTIONS = {
  hedge: "what-a-hedge",
  delta: "delta-hedge",
  protectivePut: "protective-put",
  coveredCall: "covered-call",
  collar: "collar",
} as const;

export type StrategyBook = {
  spot: number;
  rate: number;
  dividend: number;
  days: number;
  time: number;
  vol: number;
  forward: number;
  putStrike: number;
  callStrike: number;
  shares: number;
  /** ATM strike used for the delta-hedge example: K = F. */
  atmStrike: number;
  put: number;
  call: number;
  atmCall: number;
  atmPut: number;
  /** Spot deltas (vs S), the right ones for hedging shares. */
  atmCallDelta: number;
  atmPutDelta: number;
  putDelta: number;
  callDelta: number;
};

export function strategyBook(
  input: typeof STRATEGIES_EXAMPLE = STRATEGIES_EXAMPLE,
): StrategyBook {
  const rate = input.ratePct / 100;
  const dividend = input.divPct / 100;
  const time = input.days / 365;
  const vol = input.volPct / 100;
  const forward = forwardPrice(input.spot, rate, dividend, time);
  const atmStrike = forward;
  const putQ = quoteAt(forward, input.putStrike, time, rate, dividend, vol);
  const callQ = quoteAt(forward, input.callStrike, time, rate, dividend, vol);
  const atmQ = quoteAt(forward, atmStrike, time, rate, dividend, vol);
  const atmG = greeksAt(input.spot, atmStrike, time, rate, dividend, vol);
  const putG = greeksAt(input.spot, input.putStrike, time, rate, dividend, vol);
  const callG = greeksAt(input.spot, input.callStrike, time, rate, dividend, vol);
  return {
    spot: input.spot,
    rate,
    dividend,
    days: input.days,
    time,
    vol,
    forward,
    putStrike: input.putStrike,
    callStrike: input.callStrike,
    shares: input.shares,
    atmStrike,
    put: putQ.put,
    call: callQ.call,
    atmCall: atmQ.call,
    atmPut: atmQ.put,
    atmCallDelta: atmG.callDelta,
    atmPutDelta: atmG.putDelta,
    putDelta: putG.putDelta,
    callDelta: callG.callDelta,
  };
}

/** Expiry payoff of the stock-plus-options package, per share, before subtracting today's premium. */
export function strategyPayoff(
  stockAtExpiry: number,
  kind: StrategyId,
  putStrike: number,
  callStrike: number,
): number {
  const put = Math.max(putStrike - stockAtExpiry, 0);
  const call = Math.max(stockAtExpiry - callStrike, 0);
  if (kind === "protective-put") return stockAtExpiry + put;
  if (kind === "covered-call") return stockAtExpiry - call;
  return stockAtExpiry + put - call;
}

/** Today's option outlay per share, besides the stock. A credit is negative. */
export function strategyPremium(kind: StrategyId, putPrice: number, callPrice: number): number {
  if (kind === "protective-put") return putPrice;
  if (kind === "covered-call") return -callPrice;
  return putPrice - callPrice;
}

/**
 * P/L versus buying the stock at today's spot and paying (or receiving) the option premium.
 * The premium is not grown forward; this is the usual teaching picture, not a financing P/L.
 */
export function strategyPnl(
  stockAtExpiry: number,
  kind: StrategyId,
  book: Pick<StrategyBook, "spot" | "putStrike" | "callStrike" | "put" | "call">,
): number {
  return (
    strategyPayoff(stockAtExpiry, kind, book.putStrike, book.callStrike) -
    book.spot -
    strategyPremium(kind, book.put, book.call)
  );
}

/** One-share calls to sell so that n · callDelta offsets `shares` long shares. */
export function callsToShort(shares: number, callDelta: number): number {
  if (!(callDelta > 0)) throw new Error("call delta must be positive");
  return shares / callDelta;
}

/** One-share puts to buy so that n · |putDelta| offsets `shares` long shares. */
export function putsToLong(shares: number, putDelta: number): number {
  const weight = Math.abs(putDelta);
  if (!(weight > 0)) throw new Error("put delta must be non-zero");
  return shares / weight;
}

export type DeltaHedge = {
  spot: number;
  callDelta: number;
  putDelta: number;
  callsToSell: number;
  putsToBuy: number;
  /** Listed 100-share contracts equivalent to callsToSell one-share calls. */
  callContracts: number;
  putContracts: number;
};

export function deltaHedgeAt(book: StrategyBook, spot: number): DeltaHedge {
  const forward = forwardPrice(spot, book.rate, book.dividend, book.time);
  const greeks = greeksAt(spot, book.atmStrike, book.time, book.rate, book.dividend, book.vol);
  const callsToSell = callsToShort(book.shares, greeks.callDelta);
  const putsToBuy = putsToLong(book.shares, greeks.putDelta);
  return {
    spot,
    callDelta: greeks.callDelta,
    putDelta: greeks.putDelta,
    callsToSell,
    putsToBuy,
    callContracts: callsToSell / 100,
    putContracts: putsToBuy / 100,
  };
}

export type PayoffPoint = {
  stock: number;
  stockOnly: number;
  payoff: number;
  pnl: number;
};

export function payoffPoints(
  kind: StrategyId,
  book: StrategyBook,
  from = 70,
  to = 130,
  step = 1,
): PayoffPoint[] {
  const out: PayoffPoint[] = [];
  for (let stock = from; stock <= to + 1e-9; stock += step) {
    const payoff = strategyPayoff(stock, kind, book.putStrike, book.callStrike);
    out.push({
      stock,
      stockOnly: stock,
      payoff,
      pnl: strategyPnl(stock, kind, book),
    });
  }
  return out;
}

/** P/L of each option leg alone at expiry, per share, after its own premium (null when the package has no such leg). */
export function legPnl(
  stockAtExpiry: number,
  kind: StrategyId,
  book: Pick<StrategyBook, "putStrike" | "callStrike" | "put" | "call">,
): { put: number | null; call: number | null } {
  const hasPut = kind !== "covered-call";
  const hasCall = kind !== "protective-put";
  return {
    put: hasPut ? Math.max(book.putStrike - stockAtExpiry, 0) - book.put : null,
    call: hasCall ? book.call - Math.max(stockAtExpiry - book.callStrike, 0) : null,
  };
}

/** Floor (worst P/L at expiry, per share) when a long put caps the loss; null when the loss is open (covered call). */
export function strategyFloor(kind: StrategyId, book: StrategyBook): number | null {
  if (kind === "covered-call") return null;
  // Below the put strike the package is flat, so any stock price under it gives the floor.
  return strategyPnl(Math.min(book.putStrike, book.spot) / 2, kind, book);
}

/** Cap (best P/L at expiry, per share) when a short call gives up the upside; null when it is open. */
export function strategyCap(kind: StrategyId, book: StrategyBook): number | null {
  if (kind === "protective-put") return null;
  return strategyPnl(book.callStrike * 10, kind, book);
}

/** Stock price at expiry where the package P/L is zero (the P/L is nondecreasing in the stock). */
export function strategyBreakeven(kind: StrategyId, book: StrategyBook): number {
  let lo = 0;
  let hi = book.spot * 4;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (strategyPnl(mid, kind, book) < 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** One plain line over the payoff chart; every number comes from the book (Black-76 premiums). */
export function strategyCaption(
  floor: number | null,
  cap: number | null,
  breakeven: number,
): string {
  const lose =
    floor != null
      ? `you can lose at most ${Math.abs(floor).toFixed(2)} a share`
      : "the loss below is not capped";
  const gain = cap != null ? `, and gain at most ${cap.toFixed(2)}` : "";
  return `Profit or loss per share at expiry: ${lose}${gain}; above ${breakeven.toFixed(2)} the package makes money.`;
}
