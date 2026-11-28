/**
 * The equation each page shows at the bottom, and the symbols those equations use.
 * Every symbol in a formula must be in SYMBOLS (the test tokenizes the formulas to check).
 * Symbols that are levers take their meaning and units straight from LEVER_DEFINITIONS, so the
 * equation, the slider definition and the case sentences cannot disagree.
 */
import { LEVER_DEFINITIONS, type LeverId } from "./lever-definitions.ts";

export type SymbolDefinition = {
  symbol: string;
  /** Plain meaning. */
  meaning: string;
  /** Units, or what the number is. */
  units: string;
  /** Set when the symbol is a lever. Meaning and units then come from LEVER_DEFINITIONS. */
  lever?: LeverId;
};

function fromLever(symbol: string, lever: LeverId, meaning?: string): SymbolDefinition {
  const def = LEVER_DEFINITIONS[lever];
  return { symbol, lever, meaning: meaning ?? def.definition, units: def.units };
}

export const SYMBOLS: Record<string, SymbolDefinition> = {
  S: fromLever("S", "spot"),
  T: fromLever("T", "days"),
  r: fromLever("r", "rate"),
  q: fromLever("q", "div"),
  σATM: fromLever("σATM", "vol"),
  α: fromLever("α", "slope"),
  β: fromLever("β", "convexity"),
  K: {
    symbol: "K",
    meaning: "The strike: the price at which the option can be exercised.",
    units: "Dollars per share. K/F is the strike as a percent of the forward, the Probe lever.",
  },
  F: {
    symbol: "F",
    meaning: "The forward price: the price for delivery at expiry that leaves nobody a free profit. F = S·exp((r−q)T).",
    units: "Dollars per share.",
  },
  σ: {
    symbol: "σ",
    meaning: "Annualized implied volatility used at the strike K, also written σ(K). At the money it is σATM.",
    units: "A decimal per year. 0.22 is 22%.",
  },
  k: {
    symbol: "k",
    meaning: "Log-moneyness: how far the strike is from the forward, in log terms. Zero at the forward, negative below it.",
    units: "No units.",
  },
  DF: {
    symbol: "DF",
    meaning: "Discount factor: what $1 paid at expiry is worth today.",
    units: "No units. Below 1 when r is above 0.",
  },
  d1: {
    symbol: "d1",
    meaning: "How far the forward sits above the strike, in volatility units over the life of the option, plus half the variance.",
    units: "No units. A count of standard deviations.",
  },
  d2: {
    symbol: "d2",
    meaning: "d1 minus the total volatility over the life of the option, σ√T.",
    units: "No units. A count of standard deviations.",
  },
  N: {
    symbol: "N(·)",
    meaning: "The standard normal cumulative distribution function: the chance that a standard normal draw is below the number inside.",
    units: "A probability, between 0 and 1.",
  },
  exp: {
    symbol: "exp",
    meaning: "The exponential function. exp(x) = e^x, where e ≈ 2.71828 is Euler’s number.",
    units: "No units.",
  },
  ln: {
    symbol: "ln",
    meaning: "The natural logarithm, the inverse of exp.",
    units: "No units.",
  },
  C: {
    symbol: "C",
    meaning: "The call price: the fee for the right to buy at K.",
    units: "Dollars per share.",
  },
  P: {
    symbol: "P",
    meaning: "The put price: the fee for the right to sell at K.",
    units: "Dollars per share.",
  },
  Δc: {
    symbol: "Δc",
    meaning: "Forward call delta: how much the call price moves for a small move in the forward, per dollar.",
    units: "A number between 0 and 1.",
  },
  Δp: {
    symbol: "Δp",
    meaning: "Forward put delta: how much the put price moves for a small move in the forward, per dollar.",
    units: "A number between −1 and 0.",
  },
};

export type PageEquation = {
  /** The formula exactly as shown. */
  formula: string;
  /** What it says in a few words. */
  label: string;
};

export type PageEquations = {
  equations: PageEquation[];
  /** Symbols to list under the equations, in this order. Must cover every symbol in the formulas. */
  where: string[];
};

const F_EQ: PageEquation = { label: "Forward", formula: "F = S·exp((r−q)T)" };
const DF_EQ: PageEquation = { label: "Discount factor", formula: "DF = exp(−rT)" };
const D1_EQ: PageEquation = { label: "d1", formula: "d1 = [ln(F/K) + ½σ²T] / (σ√T)" };
const D2_EQ: PageEquation = { label: "d2", formula: "d2 = d1 − σ√T" };

export const PAGE_EQUATIONS = {
  forward: {
    equations: [F_EQ],
    where: ["F", "S", "r", "q", "T", "exp"],
  },
  price: {
    equations: [
      F_EQ,
      DF_EQ,
      D1_EQ,
      D2_EQ,
      { label: "Call", formula: "C = DF·[F·N(d1) − K·N(d2)]" },
      { label: "Put", formula: "P = DF·[K·N(−d2) − F·N(−d1)]" },
    ],
    where: ["C", "P", "F", "S", "K", "r", "q", "T", "σ", "DF", "d1", "d2", "N", "exp", "ln"],
  },
  delta: {
    equations: [
      { label: "Call delta", formula: "Δc = N(d1)" },
      { label: "Put delta", formula: "Δp = −N(−d1)" },
      D1_EQ,
    ],
    where: ["Δc", "Δp", "N", "d1", "F", "K", "σ", "T", "ln"],
  },
  smile: {
    equations: [
      { label: "Smile", formula: "σ(k) = σATM + α·k + β·k²" },
      { label: "Log-moneyness", formula: "k = ln(K/F)" },
      { label: "25-delta put strike K↓ (below F)", formula: "Δp(K↓) = −N(−d1) = −0.25" },
      { label: "25-delta call strike K↑ (above F)", formula: "Δc(K↑) = N(d1) = 0.25" },
      { label: "d1, with σ = σ(k) at that strike", formula: "d1 = [ln(F/K) + ½σ²T] / (σ√T)" },
      { label: "25Δ gap: vol at K↓ minus vol at K↑", formula: "σ(K↓) − σ(K↑)" },
    ],
    where: ["σ", "σATM", "α", "β", "k", "K", "F", "T", "Δc", "Δp", "N", "d1", "ln"],
  },
  probe: {
    equations: [
      { label: "Put-call parity", formula: "C − P = DF·(F − K)" },
      DF_EQ,
      D1_EQ,
      D2_EQ,
    ],
    where: ["C", "P", "DF", "F", "K", "r", "T", "σ", "d1", "d2", "exp", "ln"],
  },
} satisfies Record<string, PageEquations>;

/** Every symbol token in a formula. Function names are tokens too. */
export function symbolsIn(formula: string): string[] {
  const found = new Set<string>();
  for (const m of formula.matchAll(/σATM|Δc|Δp|exp|ln|DF|d1|d2|N|[A-Za-zαβσ]/g)) found.add(m[0]);
  return [...found];
}
