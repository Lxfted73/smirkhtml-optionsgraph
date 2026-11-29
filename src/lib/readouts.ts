/**
 * Every number the Greeks readout shows, defined once. The readout panel, the equation "where"
 * list and the tests all read this map, so a definition cannot differ between places.
 *
 * All values are Black-76 at the probed strike, with the vol at that strike held fixed while a
 * Greek is taken (sticky strike). Delta, gamma, theta and rho are written against spot S.
 */

export type ReadoutId =
  | "call"
  | "put"
  | "delta"
  | "gamma"
  | "vega"
  | "theta"
  | "rho"
  | "d1"
  | "d2"
  | "nd1"
  | "nd2"
  | "forward"
  | "kOverF"
  | "logK"
  | "iv"
  | "time"
  | "df"
  | "parity";

export type ReadoutDefinition = {
  term: string;
  /** The symbol as it appears in the equations. */
  symbol: string;
  /** How it is computed, in the notation of the Equations section. */
  formula: string;
  definition: string;
  units: string;
  /** One line on why it matters for understanding options. */
  why: string;
};

export const READOUT_GROUPS: { title: string; ids: ReadoutId[] }[] = [
  { title: "Price", ids: ["call", "put", "parity"] },
  { title: "Greeks", ids: ["delta", "gamma", "vega", "theta", "rho"] },
  { title: "Inside the formula", ids: ["d1", "d2", "nd1", "nd2"] },
  { title: "Where the strike sits", ids: ["forward", "kOverF", "logK", "iv", "time", "df"] },
];

export const READOUTS: Record<ReadoutId, ReadoutDefinition> = {
  call: {
    term: "Call price",
    symbol: "C",
    formula: "C = DF·[F·N(d1) − K·N(d2)]",
    definition:
      "The fee for the right, not the duty, to buy one share at K when the option expires.",
    units: "Dollars per share. One contract is 100 shares.",
    why: "It is the number the whole page is built to explain. Every other value here says how this one will change.",
  },
  put: {
    term: "Put price",
    symbol: "P",
    formula: "P = DF·[K·N(−d2) − F·N(−d1)]",
    definition:
      "The fee for the right, not the duty, to sell one share at K when the option expires.",
    units: "Dollars per share. One contract is 100 shares.",
    why: "It is the price of downside protection. Put and call prices are tied together by parity, so one fixes the other.",
  },
  parity: {
    term: "Put-call parity gap",
    symbol: "C − P − DF·(F − K)",
    formula: "C − P = DF·(F − K)",
    definition:
      "The call price minus the put price, minus DF·(F − K), the discounted gap between forward and strike. It should be zero.",
    units: "Dollars per share. Zero up to rounding.",
    why: "A buyer of the call and seller of the put at the same strike owns the stock at K. If the gap is not zero, someone is getting a free lunch, so a gap points to a bad input.",
  },
  delta: {
    term: "Delta",
    symbol: "ΔSc, ΔSp",
    formula: "ΔSc = exp(−qT)·N(d1); ΔSp = exp(−qT)·[N(d1) − 1]",
    definition:
      "How much the option price moves for a $1 move in the spot price S, with the rest held still.",
    units: "Dollars of option per dollar of spot. 0 to 1 for a call, −1 to 0 for a put.",
    why: "It is the hedge ratio: how many shares offset one option. It also roughly reads as the odds of finishing in the money.",
  },
  gamma: {
    term: "Gamma",
    symbol: "Γ",
    formula: "Γ = exp(−qT)·φ(d1) / (S·σ·√T)",
    definition:
      "How much delta changes for a $1 move in spot. The curvature of the price against spot. The same for the call and the put.",
    units: "Change in delta per dollar of spot.",
    why: "It says how fast a hedge goes stale. High gamma, near the money and near expiry, means constant re-hedging.",
  },
  vega: {
    term: "Vega",
    symbol: "ν",
    formula: "ν = S·exp(−qT)·φ(d1)·√T / 100",
    definition:
      "How much the option price moves when the vol at this strike rises by one vol point, for example 22% to 23%. The same for the call and the put.",
    units: "Dollars per share per 1 vol point.",
    why: "It is the exposure to a view on volatility rather than direction. Long options are long vega.",
  },
  theta: {
    term: "Theta",
    symbol: "Θc, Θp",
    formula: "Θc = [−S·exp(−qT)·φ(d1)·σ / (2√T) − r·K·DF·N(d2) + q·S·exp(−qT)·N(d1)] / 365",
    definition:
      "How much the option price changes as one calendar day passes, with spot, vol and rates held still. Usually negative for a buyer.",
    units: "Dollars per share per calendar day.",
    why: "It is the cost of holding the option. Time decay is what a buyer pays and a seller collects while waiting for the move.",
  },
  rho: {
    term: "Rho",
    symbol: "ρc, ρp",
    formula: "ρc = K·T·DF·N(d2) / 100; ρp = −K·T·DF·N(−d2) / 100",
    definition:
      "How much the option price moves when the rate r rises by one percentage point, with spot and dividend held still.",
    units: "Dollars per share per 1 percentage point of rate.",
    why: "It is the least important Greek for short options and matters for long-dated ones. It shows how financing cost enters a price.",
  },
  d1: {
    term: "d1",
    symbol: "d1",
    formula: "d1 = [ln(F/K) + ½σ²T] / (σ√T)",
    definition:
      "How far the forward sits above the strike, measured in volatility units over the life of the option, plus half the variance.",
    units: "No units. A count of standard deviations.",
    why: "It drives delta. N(d1) is the delta of a call on the forward.",
  },
  d2: {
    term: "d2",
    symbol: "d2",
    formula: "d2 = d1 − σ√T",
    definition: "d1 minus the total volatility over the life of the option.",
    units: "No units. A count of standard deviations.",
    why: "N(d2) is the model’s chance the option finishes in the money, under the risk-neutral measure.",
  },
  nd1: {
    term: "N(d1)",
    symbol: "N(d1)",
    formula: "N(d1)",
    definition:
      "The normal cumulative distribution at d1. The call’s delta with respect to the forward.",
    units: "A number between 0 and 1.",
    why: "It is the weight on the forward in the call price: how much stock the call is worth holding.",
  },
  nd2: {
    term: "N(d2)",
    symbol: "N(d2)",
    formula: "N(d2)",
    definition:
      "The normal cumulative distribution at d2. The risk-neutral probability that the call finishes in the money.",
    units: "A probability between 0 and 1.",
    why: "It is the weight on the strike in the call price: the chance you pay K and get the stock. It is always a little below N(d1).",
  },
  forward: {
    term: "Forward price",
    symbol: "F",
    formula: "F = S·exp((r−q)T)",
    definition: "The price for delivery at expiry that leaves nobody a free profit.",
    units: "Dollars per share.",
    why: "Black-76 prices off F, not S. The strike is far or near relative to F.",
  },
  kOverF: {
    term: "Moneyness K/F",
    symbol: "K/F",
    formula: "K/F",
    definition:
      "The strike as a fraction of the forward. 1 is at the money. Below 1 a call is in the money and a put is out of it.",
    units: "A ratio. This is the Greeks lever, shown here as a percent.",
    why: "It is the plain way to say how far a strike is from the center, whatever the stock price.",
  },
  logK: {
    term: "Log-moneyness",
    symbol: "k",
    formula: "k = ln(K/F)",
    definition: "The natural log of K/F. Zero at the forward and negative below it.",
    units: "No units.",
    why: "The smile σ(k) = σATM + α·k + β·k² is written in k, so this is the input to the vol at this strike.",
  },
  iv: {
    term: "Implied vol at this strike",
    symbol: "σ",
    formula: "σ(k) = σATM + α·k + β·k²",
    definition:
      "The annualized volatility that, put into Black-76 for this strike, gives the price shown. Read off the smile.",
    units: "A percent per year on screen. A decimal in the formulas.",
    why: "It is how options are quoted. Different strikes have different vols, which is the skew.",
  },
  time: {
    term: "Time to expiry",
    symbol: "T",
    formula: "T = days ÷ 365",
    definition:
      "Calendar days until expiry, as a fraction of a year. This is the lever you set on the other pages.",
    units: "Years. 30 days is 0.082 years.",
    why: "Vol only matters through σ√T, the spread of outcomes by expiry, so time and vol trade off.",
  },
  df: {
    term: "Discount factor",
    symbol: "DF",
    formula: "DF = exp(−rT)",
    definition: "What one dollar paid at expiry is worth today.",
    units: "No units. Below 1 when r is above 0.",
    why: "The option fee is paid today and the payoff comes later, so the payoff is discounted by DF.",
  },
};
