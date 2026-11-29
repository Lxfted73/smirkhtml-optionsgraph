/**
 * One formal definition per movable lever, shared by every page.
 * The formulas are the ones in black76.ts:
 *   F = S·exp((r−q)T)      k = ln(K/F)      σ(k) = σATM + α·k + β·k²
 *   d1 = [ln(F/K) + ½σ²T] / (σ√T)      d2 = d1 − σ√T      DF = exp(−rT)
 */

/**
 * What this app means by "lever": a changeable input value in the page's equation.
 * Each lever is one variable of the formula, and each slider moves exactly one lever.
 */
export const LEVER_MEANING =
  "A lever is a changeable input value in the page’s equation. Each lever is one variable of the formula, and each slider moves one lever.";

export type LeverId = "spot" | "strike" | "days" | "rate" | "div" | "vol" | "slope" | "convexity";

export type LeverDefinition = {
  /** Short formal name with its symbol. */
  term: string;
  /** Which variable of the equation this lever is. Completes "This lever is …". */
  variable: string;
  /** What the quantity is, precisely. */
  definition: string;
  /** Units and how the slider's number maps to the formula's number. */
  units: string;
  /** Where it enters the formulas, and what it does there. */
  role: string;
  /** One-line direction: which way this lever moves the page's result. */
  trend: string;
};

export const LEVER_DEFINITIONS: Record<LeverId, LeverDefinition> = {
  spot: {
    term: "Spot price, S",
    variable: "S, the starting price in F = S·exp((r−q)T).",
    definition: "Today's market price of the underlying for immediate delivery.",
    units: "Dollars per share (or per unit of the underlying).",
    role: "The starting point of the forward, F = S·exp((r−q)T). The forward is proportional to S, so a higher S moves F up by the same percentage.",
    trend: "↑ S → ↑ F, by the same percentage.",
  },
  strike: {
    term: "Strike as a percent of the forward, K/F",
    variable: "K/F, the strike in d1, d2, and the smile σ(K).",
    definition:
      "The price at which the option can be exercised, divided by the forward price F. 100% is at the money. Below 100% is a downside strike.",
    units: "Percent of F. The slider's 90 means K = 0.90·F.",
    role: "Sets ln(F/K) in d1 and d2, and picks the point on the smile to read, k = ln(K/F), so σ(K) is the vol at that strike.",
    trend:
      "↑ K/F → a call moves out of the money and a put moves in; vol is read further along the smile.",
  },
  days: {
    term: "Time to expiry, T",
    variable: "T, the time in F, in the discount DF, and in d1 and d2. T is days ÷ 365.",
    definition: "Calendar days until the option can last be exercised.",
    units: "Days on the slider. The formulas use years, T = days ÷ 365.",
    role: "Sets how long carry builds in F = S·exp((r−q)T), the discount DF = exp(−rT), and the spread of outcomes through σ√T in d1 and d2. More time means more room for a large move. On the smile page T is not in σ(k) = σATM + α·k + β·k², so days leaves the curve itself alone. It moves where the 25-delta strikes sit, and so the 25Δ gap.",
    trend:
      "↑ T → F moves further from S in the direction of r−q (up when the rate exceeds the dividend, down when it does not).",
  },
  rate: {
    term: "Risk-free rate, r",
    variable: "r, in F = S·exp((r−q)T) and in the discount DF = exp(−rT).",
    definition: "The continuously compounded annual rate for borrowing or lending until expiry.",
    units: "Percent per year on the slider. The formulas use a decimal, so 4% is r = 0.04.",
    role: "Lifts the forward through exp(rT). When an option is priced, the same rate also discounts the fee by DF = exp(−rT). For a call struck at the forward those two effects cancel.",
    trend: "↑ r → ↑ F, through exp(rT).",
  },
  div: {
    term: "Dividend yield, q",
    variable: "q, in F = S·exp((r−q)T).",
    definition:
      "The continuous annual yield the underlying pays out. The holder of the stock collects it. The holder of the forward does not.",
    units: "Percent per year on the slider. The formulas use a decimal, so 1.5% is q = 0.015.",
    role: "Pulls the forward down through exp(−qT) in F = S·exp((r−q)T). A higher yield means a lower forward, and a cheaper at-the-money call.",
    trend: "↑ q → ↓ F, through exp(−qT).",
  },
  vol: {
    term: "At-the-money implied volatility, σATM",
    variable: "σATM, the volatility in d1 and d2 and the level of the smile.",
    definition:
      "The market's expected annualized move size for at-the-money options, as a percent. As an approximate guide, 25% vol is a typical one-standard-deviation move of about ±25% over a year; over shorter horizons that scales with √T.",
    units: "Percent per year on the slider. The formulas use a decimal, so 25% is σ = 0.25.",
    role: "It is the volatility input of Black-76 at the money. A higher number means a wider spread of outcomes by expiry. It enters through σ√T in d1 = [ln(F/K) + ½σ²T] / (σ√T) and d2 = d1 − σ√T. On the smile it is the level of the whole curve, σ(k) = σATM + α·k + β·k².",
    trend:
      "↑ σATM → higher call and put prices, because a wider spread means more upside for the option holder. The whole smile rises with it.",
  },
  slope: {
    term: "Smile slope, α",
    variable: "α, in σ(k) = σATM + α·k + β·k².",
    definition:
      "How much implied vol changes per unit of log-moneyness k = ln(K/F). It is the tilt of the smile at the forward.",
    units: "Vol (as a decimal) per unit of k. k has no units. The slider shows α itself.",
    role: "The linear term in σ(k) = σATM + α·k + β·k². A negative α makes strikes below the forward carry more vol than strikes above: equity skew.",
    trend: "More negative α → steeper put skew: downside strikes carry more vol.",
  },
  convexity: {
    term: "Smile convexity, β",
    variable: "β, in σ(k) = σATM + α·k + β·k².",
    definition:
      "The curvature of implied vol in log-moneyness k = ln(K/F). Zero means a straight line.",
    units: "Vol (as a decimal) per unit of k². k has no units. The slider shows β itself.",
    role: "The squared term in σ(k) = σATM + α·k + β·k². A positive β lifts both wings together, away from the forward.",
    trend: "↑ β → both wings of the smile rise.",
  },
};
