/**
 * The equation each page shows at the bottom, and the symbols those equations use.
 * Every symbol in a formula must be in SYMBOLS (the test tokenizes the formulas to check).
 * Symbols that are levers take their meaning and units straight from LEVER_DEFINITIONS, so the
 * equation, the slider definition and the case sentences cannot disagree.
 */
import { LEVER_DEFINITIONS, type LeverId } from "./lever-definitions.ts";
import { READOUTS, type ReadoutId } from "./readouts.ts";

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

function fromReadout(symbol: string, id: ReadoutId, meaning?: string): SymbolDefinition {
  const def = READOUTS[id];
  return { symbol, meaning: meaning ?? def.definition, units: def.units };
}

export const SYMBOLS: Record<string, SymbolDefinition> = {
  ΔSc: fromReadout(
    "ΔSc",
    "delta",
    "Call delta with respect to spot: how much the call price moves for a $1 move in S.",
  ),
  ΔSp: fromReadout(
    "ΔSp",
    "delta",
    "Put delta with respect to spot: how much the put price moves for a $1 move in S.",
  ),
  Γ: fromReadout("Γ", "gamma"),
  ν: fromReadout("ν", "vega"),
  Θc: fromReadout(
    "Θc",
    "theta",
    "Call theta: how much the call price changes in one calendar day, spot, vol and rates held still.",
  ),
  Θp: fromReadout(
    "Θp",
    "theta",
    "Put theta: how much the put price changes in one calendar day, spot, vol and rates held still.",
  ),
  ρc: fromReadout(
    "ρc",
    "rho",
    "Call rho: how much the call price moves when r rises by one percentage point.",
  ),
  ρp: fromReadout(
    "ρp",
    "rho",
    "Put rho: how much the put price moves when r rises by one percentage point.",
  ),
  φ: {
    symbol: "φ(·)",
    meaning:
      "The standard normal density: the height of the bell curve at the number inside, φ(x) = exp(−x²/2) / √(2π).",
    units: "A density. About 0.399 at zero.",
  },
  π: { symbol: "π", meaning: "The circle constant, about 3.14159.", units: "No units." },
  S: fromLever("S", "spot"),
  T: fromLever("T", "days"),
  r: fromLever("r", "rate"),
  q: fromLever("q", "div"),
  σATM: fromLever("σATM", "vol"),
  α: fromLever("α (slope)", "slope"),
  β: fromLever("β (curvature)", "convexity"),
  K: {
    symbol: "K",
    meaning: "The strike: the price at which the option can be exercised.",
    units: "Dollars per share. K/F is the strike as a percent of the forward, the Greeks lever.",
  },
  Kp: {
    symbol: "Kp",
    meaning: "The put strike in a protective put or a collar: the floor under the stock at expiry.",
    units: "Dollars per share. Below the call strike Kc in a collar.",
  },
  Kc: {
    symbol: "Kc",
    meaning: "The call strike in a covered call or a collar: the cap on the stock at expiry.",
    units: "Dollars per share. Above the put strike Kp in a collar.",
  },
  Cmkt: {
    symbol: "Cmkt",
    meaning:
      "The observed market price of the call. Implied vol is the σ that makes the Black-76 call equal this price.",
    units: "Dollars per option.",
  },
  C_model: {
    symbol: "C_model",
    meaning:
      "The model price: the Black-76 call computed from F, K, T, r and the vol you choose. Everything in the formula is known except σ.",
    units: "Dollars per option.",
  },
  C_mkt: {
    symbol: "C_mkt",
    meaning:
      "The market price of the call: what someone would pay for it now. In this app it is a synthetic price printed from a hidden vol.",
    units: "Dollars per option.",
  },
  F: {
    symbol: "F",
    meaning:
      "The forward price: the price for delivery at expiry that leaves nobody a free profit. F = S·exp((r−q)T).",
    units: "Dollars per share.",
  },
  σ: {
    symbol: "σ",
    meaning:
      "Annualized implied volatility used at the strike K, also written σ(K). At the money it is σATM.",
    units: "A decimal per year. 0.22 is 22%.",
  },
  k: {
    symbol: "k",
    meaning:
      "Log-moneyness k = ln(K/F): how far the strike is from the forward, in log terms. Zero at the forward, negative below it. This is the shared input that α (slope) and β (curvature) act on.",
    units: "No units.",
  },
  DF: {
    symbol: "DF",
    meaning: "Discount factor: what $1 paid at expiry is worth today.",
    units: "No units. Below 1 when r is above 0.",
  },
  d1: {
    symbol: "d1",
    meaning:
      "How far the forward sits above the strike, in volatility units over the life of the option, plus half the variance.",
    units: "No units. A count of standard deviations.",
  },
  d2: {
    symbol: "d2",
    meaning: "d1 minus the total volatility over the life of the option, σ√T.",
    units: "No units. A count of standard deviations.",
  },
  N: {
    symbol: "N(·)",
    meaning:
      "The standard normal cumulative distribution function: the chance that a standard normal draw is below the number inside.",
    units: "A probability, between 0 and 1.",
  },
  exp: {
    symbol: "exp",
    meaning: "The exponential function. exp(x) = e^x, where e ≈ 2.71828 is Euler’s number.",
    units: "No units.",
  },
  RR: {
    symbol: "RR",
    meaning:
      "25-delta risk reversal on this page: the 25Δ put vol minus the 25Δ call vol. Positive when puts are richer.",
    units: "Vol points.",
  },
  BF: {
    symbol: "BF",
    meaning:
      "25-delta butterfly: the average of the 25Δ put and call vols minus ATM vol. How far the wings sit above the middle.",
    units: "Vol points.",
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
    meaning:
      "Forward call delta: how much the call price moves for a small move in the forward, per dollar.",
    units: "A number between 0 and 1.",
  },
  Δp: {
    symbol: "Δp",
    meaning:
      "Forward put delta: how much the put price moves for a small move in the forward, per dollar.",
    units: "A number between −1 and 0.",
  },
  n: {
    symbol: "n",
    meaning:
      "Contracts in the book's position: positive if the book is long the options, negative if short.",
    units: "Contracts.",
  },
  m: {
    symbol: "m",
    meaning: "The contract multiplier: shares one listed equity option contract covers.",
    units: "100 shares per contract.",
  },
  h: {
    symbol: "h",
    meaning: "Shares to trade so the book is delta-flat: positive to buy, negative to sell.",
    units: "Shares.",
  },
  dS: {
    symbol: "dS",
    meaning: "The move in the stock price since the Greeks were read.",
    units: "Dollars per share.",
  },
  dt: {
    symbol: "dt",
    meaning: "Calendar days that have passed since the Greeks were read.",
    units: "Days.",
  },
  dσ: {
    symbol: "dσ",
    meaning: "The change in implied vol (a drop is negative).",
    units: "Vol points (1 point = 0.01).",
  },
  dV: {
    symbol: "dV",
    meaning: "The change in the value of the book's option position.",
    units: "Dollars, for the whole position.",
  },
  L: {
    symbol: "L",
    meaning: "The vega limit risk sets for a trade: the most vega the trade may carry.",
    units: "Dollars per vol point.",
  },
  ΔS: {
    symbol: "ΔS",
    meaning: "Spot delta of one option: exp(−qT)·N(d1) for a call, exp(−qT)·[N(d1) − 1] for a put.",
    units: "Per share, between −1 and 1.",
  },
  Θ: {
    symbol: "Θ",
    meaning:
      "Theta of one option (the call or put formula, whichever the book holds), per calendar day.",
    units: "Dollars per share per day.",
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
      { label: "Risk reversal: 25Δ put vol minus 25Δ call vol", formula: "RR = σ(K↓) − σ(K↑)" },
      {
        label: "Butterfly: average wing vol minus ATM vol",
        formula: "BF = ½[σ(K↓) + σ(K↑)] − σATM",
      },
      { label: "25Δ put over ATM", formula: "σ(K↓) − σATM = BF + ½·RR" },
    ],
    where: ["σ", "σATM", "α", "β", "k", "K", "F", "T", "Δc", "Δp", "N", "d1", "ln", "RR", "BF"],
  },
  iv: {
    equations: [
      {
        label: "Implied vol: the σ that solves this (no closed form; solved numerically)",
        formula: "C_model(σ) = C_mkt",
      },
      {
        label: "Black-76 call, the model",
        formula: "C_model = exp(−rT)·[F·N(d1) − K·N(d2)]",
      },
      D1_EQ,
      D2_EQ,
      F_EQ,
    ],
    where: ["C_model", "C_mkt", "σ", "F", "S", "K", "r", "q", "T", "d1", "d2", "N", "exp", "ln"],
  },
  greeks: {
    equations: [
      { label: "Vol at this strike (the smile)", formula: "σ = σATM + α·k + β·k²" },
      { label: "Log-moneyness", formula: "k = ln(K/F)" },
      F_EQ,
      DF_EQ,
      D1_EQ,
      D2_EQ,
      { label: "Call", formula: "C = DF·[F·N(d1) − K·N(d2)]" },
      { label: "Put", formula: "P = DF·[K·N(−d2) − F·N(−d1)]" },
      { label: "Put-call parity", formula: "C − P = DF·(F − K)" },
      { label: "Normal density", formula: "φ(d1) = exp(−d1²/2) / √(2π)" },
      { label: "Delta, call (spot)", formula: "ΔSc = exp(−qT)·N(d1)" },
      { label: "Delta, put (spot)", formula: "ΔSp = exp(−qT)·[N(d1) − 1]" },
      { label: "Gamma (call and put)", formula: "Γ = exp(−qT)·φ(d1) / (S·σ·√T)" },
      { label: "Vega per vol point (call and put)", formula: "ν = S·exp(−qT)·φ(d1)·√T / 100" },
      {
        label: "Theta per day, call",
        formula: "Θc = [−S·exp(−qT)·φ(d1)·σ / (2√T) − r·K·DF·N(d2) + q·S·exp(−qT)·N(d1)] / 365",
      },
      {
        label: "Theta per day, put",
        formula: "Θp = [−S·exp(−qT)·φ(d1)·σ / (2√T) + r·K·DF·N(−d2) − q·S·exp(−qT)·N(−d1)] / 365",
      },
      { label: "Rho per 1%, call", formula: "ρc = K·T·DF·N(d2) / 100" },
      { label: "Rho per 1%, put", formula: "ρp = −K·T·DF·N(−d2) / 100" },
    ],
    where: [
      "C",
      "P",
      "σATM",
      "α",
      "β",
      "k",
      "DF",
      "F",
      "S",
      "K",
      "r",
      "q",
      "T",
      "σ",
      "d1",
      "d2",
      "N",
      "φ",
      "π",
      "ΔS",
      "Θ",
      "ΔSc",
      "ΔSp",
      "Γ",
      "ν",
      "Θc",
      "Θp",
      "ρc",
      "ρp",
      "exp",
      "ln",
    ],
  },
  book: {
    equations: [
      { label: "Hedge sizing: shares to trade", formula: "h = −n·m·ΔS" },
      { label: "Event vega: change for a vol move", formula: "dV ≈ n·m·ν·dσ" },
      {
        label: "P&L explain: change from the Greeks",
        formula: "dV ≈ n·m·(ΔS·dS + ½·Γ·dS² + Θ·dt)",
      },
      {
        label: "Rebalance: trade after a jump (Γ is the first guess)",
        formula: "h = −n·m·[ΔS(S + dS) − ΔS(S)] ≈ −n·m·Γ·dS",
      },
      { label: "Vega limit (the trade's size in vega)", formula: "|n|·m·ν ≤ L" },
      F_EQ,
      D1_EQ,
      { label: "Black-76 call", formula: "C = DF·[F·N(d1) − K·N(d2)]" },
      { label: "Black-76 put", formula: "P = DF·[K·N(−d2) − F·N(−d1)]" },
    ],
    where: [
      "h",
      "n",
      "m",
      "ΔS",
      "ν",
      "dσ",
      "dV",
      "dS",
      "Γ",
      "Θ",
      "dt",
      "S",
      "L",
      "F",
      "q",
      "r",
      "T",
      "K",
      "σ",
      "d1",
      "d2",
      "N",
      "C",
      "P",
      "DF",
      "exp",
      "ln",
    ],
  },
  strategies: {
    equations: [
      { label: "Protective put at expiry (S is the stock then)", formula: "S + (Kp − S)+" },
      { label: "Covered call at expiry", formula: "S − (S − Kc)+" },
      { label: "Collar at expiry", formula: "S + (Kp − S)+ − (S − Kc)+" },
      { label: "Protective put premium, today", formula: "P" },
      { label: "Covered call credit, today", formula: "C" },
      { label: "Collar net premium, today", formula: "P − C" },
      { label: "One-share calls to sell to offset 100 shares", formula: "100 / ΔSc" },
      { label: "One-share puts to buy to offset 100 shares", formula: "100 / (−ΔSp)" },
      { label: "Black-76 call", formula: "C = DF·[F·N(d1) − K·N(d2)]" },
      { label: "Black-76 put", formula: "P = DF·[K·N(−d2) − F·N(−d1)]" },
    ],
    where: ["S", "Kp", "Kc", "C", "P", "ΔSc", "ΔSp", "F", "K", "DF", "d1", "d2", "N"],
  },
} satisfies Record<string, PageEquations>;

/** Every symbol token in a formula. Function names are tokens too. */
/**
 * Header under “One strike / Greeks”: each Greek the page reads (and the cases target) as a slope of
 * the Black-76 price at one strike, in the readout units. Matches greeksAt (black76.ts) and the
 * finite-difference tests in greeks.test.ts: σ is held at σ(K) while each slope is taken (sticky strike).
 */
export const GREEKS_HEADER = {
  parts: ["ΔS = ∂C/∂S", "Γ = ∂²C/∂S²", "ν = ∂C/∂σ ÷ 100", "Θ = −∂C/∂T ÷ 365"],
  note: "C is the Black-76 call at strike K (for a put, use P). S is spot, T the years to expiry, σ = σ(K) the smile vol at K, held fixed for each slope. ΔS (spot delta) and Γ are per $1 of S, ν per vol point, Θ per calendar day.",
  where: ["ΔS", "Γ", "ν", "Θ", "C", "P", "S", "K", "T", "σ"],
} as const;

export function symbolsIn(formula: string): string[] {
  const found = new Set<string>();
  for (const m of formula.matchAll(
    /C_model|C_mkt|Cmkt|σATM|RR|BF|ΔSc|ΔSp|ΔS|Δc|Δp|Θc|Θp|Θ|ρc|ρp|Kp|Kc|exp|ln|DF|d1|d2|dS|dt|dσ|dV|N|[A-Za-zαβσΓνφπ]/g,
  ))
    found.add(m[0]);
  return [...found];
}
