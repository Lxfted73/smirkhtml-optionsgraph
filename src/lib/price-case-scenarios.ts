/**
 * Short illustrative scenario lines for Price cases. The line is chosen from the
 * case number (seed offset 202) so the mapping stays put. Each line must fit
 * the case's vol, days, rate, and dividend buckets. A longer story and a
 * "Things to note" line are looked up from that same line; they do not change
 * which item is picked.
 */
import { priceInputs } from "./cases.ts";

export const PRICE_SCENARIO_OFFSET = 202;

export type VolTone = "quiet" | "ordinary" | "event";
export type DaysTone = "short" | "term" | "leap";
export type RateTone = "low" | "ordinary" | "high";
export type DivTone = "low" | "ordinary" | "high";

export type Tones = { vol: VolTone; days: DaysTone; rate: RateTone; div: DivTone };

export type PriceScenario = {
  line: string;
  vol: readonly VolTone[];
  days: readonly DaysTone[];
  rate?: readonly RateTone[];
  div?: readonly DivTone[];
};

/** Bucket edges: vol vs 20 / 30 (NORMAL is 25±5), days vs 30 / 90, rate vs 2.5 / 5, div vs 0.75 / 2.5. */
export function tonesOf(input: { atmPct: number; days: number; ratePct: number; divPct: number }): Tones {
  const vol: VolTone = input.atmPct < 20 ? "quiet" : input.atmPct > 30 ? "event" : "ordinary";
  const days: DaysTone = input.days <= 30 ? "short" : input.days >= 90 ? "leap" : "term";
  const rate: RateTone = input.ratePct < 2.5 ? "low" : input.ratePct > 5 ? "high" : "ordinary";
  const div: DivTone = input.divPct < 0.75 ? "low" : input.divPct > 2.5 ? "high" : "ordinary";
  return { vol, days, rate, div };
}

export const PRICE_SCENARIOS: readonly PriceScenario[] = [
  { line: "Utility, quiet month", vol: ["quiet"], days: ["short", "term"], div: ["ordinary", "high"] },
  { line: "Consumer staple, calm tape", vol: ["quiet"], days: ["short", "term"], div: ["ordinary", "high"] },
  { line: "Blue-chip, quiet month", vol: ["quiet"], days: ["short", "term"] },
  { line: "Index, ordinary month", vol: ["ordinary"], days: ["short", "term"] },
  { line: "Bank, ordinary month", vol: ["ordinary"], days: ["short", "term"] },
  { line: "Semiconductor, ordinary month", vol: ["ordinary"], days: ["short", "term"], div: ["low", "ordinary"] },
  { line: "Energy name, ordinary month", vol: ["ordinary"], days: ["short", "term"] },
  { line: "Chip stock before earnings", vol: ["event"], days: ["short"], div: ["low", "ordinary"] },
  { line: "Software name, earnings month", vol: ["event"], days: ["short"], div: ["low", "ordinary"] },
  { line: "Biotech, event month", vol: ["event"], days: ["short", "term"], div: ["low", "ordinary"] },
  { line: "Airline, high-vol month", vol: ["event"], days: ["short", "term"] },
  { line: "Gold miner, eventful month", vol: ["event"], days: ["short", "term"] },
  { line: "Blue-chip, long-dated LEAP", vol: ["quiet", "ordinary"], days: ["leap"] },
  { line: "Index LEAP", vol: ["ordinary"], days: ["leap"] },
  { line: "Growth-name LEAP", vol: ["quiet", "ordinary"], days: ["leap"], div: ["low", "ordinary"] },
  { line: "High-vol LEAP", vol: ["event"], days: ["leap"] },
  { line: "High-rate 2023, ordinary name", vol: ["quiet", "ordinary", "event"], days: ["short", "term"], rate: ["high"] },
  { line: "Zero-rate era, equity", vol: ["quiet", "ordinary", "event"], days: ["short", "term"], rate: ["low"] },
  { line: "Bank after rate decision", vol: ["ordinary", "event"], days: ["short", "term"], rate: ["ordinary", "high"] },
  { line: "REIT, ordinary month", vol: ["quiet", "ordinary"], days: ["short", "term"], div: ["high"] },
];

export function scenarioFits(scenario: PriceScenario, tones: Tones): boolean {
  if (!scenario.vol.includes(tones.vol)) return false;
  if (!scenario.days.includes(tones.days)) return false;
  if (scenario.rate && !scenario.rate.includes(tones.rate)) return false;
  if (scenario.div && !scenario.div.includes(tones.div)) return false;
  return true;
}

export function eligibleScenarios(tones: Tones): PriceScenario[] {
  return PRICE_SCENARIOS.filter((s) => scenarioFits(s, tones));
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}



/** Two or three sentences for the case card. Does not name the target value. */
export const PRICE_CASE_STORIES: Record<string, string> = {
  "Utility, quiet month": "This case is a utility: a steady name in a quiet month. Vol is calm, and the dividend is a real part of the carry, the way a regulated payer often looks. Find the fee for an at-the-money call that would fit that book.",
  "Consumer staple, calm tape": "This case is a consumer staple on a calm tape. The name pays a regular dividend and is not being priced for a shock. Find the at-the-money call fee in that quiet setting.",
  "Blue-chip, quiet month": "This case is a blue-chip in a quiet month. Nothing unusual is in the carry or the vol, just a regular name and a short window. Find the at-the-money call fee for that setup.",
  "Index, ordinary month": "This case is an equity index in an ordinary month. Index vol is typically moderate, and the dividend is the usual basket yield. Find the at-the-money call fee a desk would quote on that index.",
  "Bank, ordinary month": "This case is a bank in an ordinary month. Vol is in a normal range, and the name still pays a dividend. Find the at-the-money call fee for that book.",
  "Semiconductor, ordinary month": "This case is a semiconductor name in an ordinary month. The yield is thin or modest, as it often is for a chip maker, and vol is not in an event spike. Find the at-the-money call fee.",
  "Energy name, ordinary month": "This case is an energy name in an ordinary month. Vol is typical, not a shock, and the carry is unremarkable. Find the at-the-money call fee for that tape.",
  "Chip stock before earnings": "This case is a chip stock in a short window before earnings. Vol is elevated because a print is still in the life of the option, and the yield is thin. Find the at-the-money call fee that prices that event risk.",
  "Software name, earnings month": "This case is a software name in an earnings month. The window is short, vol is rich, and there is little or no dividend. Find the at-the-money call fee for that eventful week or two.",
  "Biotech, event month": "This case is a biotech in an eventful stretch. Vol is high because a catalyst sits in the window, and the name pays little or no dividend. Find the at-the-money call fee that would go with that risk.",
  "Airline, high-vol month": "This case is an airline in a high-vol month. The name can jump on fuel, traffic, or headlines, so the option is being priced for a larger move. Find the at-the-money call fee in that noisy tape.",
  "Gold miner, eventful month": "This case is a gold miner in an eventful month. Vol is elevated, as it often is when the metal or the mine is in the news. Find the at-the-money call fee for that setup.",
  "Blue-chip, long-dated LEAP": "This case is a blue-chip with a long-dated LEAP. Time is stretched, so the fee has more room to build than a one-month quote. Find the at-the-money call fee for that longer window.",
  "Index LEAP": "This case is an equity-index LEAP. Vol is ordinary, and the long time to expiry lets carry and time value both build. Find the at-the-money call fee on that longer-dated index option.",
  "Growth-name LEAP": "This case is a growth name with a long-dated LEAP. The yield is low or modest, and the long window is the main feature. Find the at-the-money call fee for that LEAP.",
  "High-vol LEAP": "This case is a high-vol name with a long-dated LEAP. Both time and a rich vol are in the quote, so the fee can be large even without a near event. Find the at-the-money call fee for that longer, noisier window.",
  "High-rate 2023, ordinary name": "This case is an ordinary name in a high-rate, 2023-style setting. Borrowing costs are elevated, so the forward sits further above spot than in a quiet-rate year. Find the at-the-money call fee under that carry.",
  "Zero-rate era, equity": "This case is an equity in a near-zero-rate setting, like the 2020–21 era. The dividend can outrun the rate, so the forward may sit a little below spot. Find the at-the-money call fee in that carry.",
  "Bank after rate decision": "This case is a bank around a rate decision. Vol can be ordinary or elevated, and the rate backdrop is not a low-rate regime. Find the at-the-money call fee that would go with that tape.",
  "REIT, ordinary month": "This case is a REIT in an ordinary month. The dividend is high, so it pulls the forward down, and vol is not in a shock. Find the at-the-money call fee for that high-yield name.",
};

export function pickPriceScenario(caseId: number): PriceScenario {
  const tones = tonesOf(priceInputs(caseId));
  const pool = eligibleScenarios(tones);
  if (!pool.length) {
    throw new Error(`No Price scenario fits case ${caseId} (${tones.vol}, ${tones.days}, ${tones.rate}, ${tones.div})`);
  }
  const rand = rng(caseId * 1000 + PRICE_SCENARIO_OFFSET);
  return pool[Math.floor(rand() * pool.length)]!;
}

/** Illustrative scenario line for a Price case number. Deterministic; does not change which item is picked. */
export function priceCaseScenario(caseId: number): string {
  return pickPriceScenario(caseId).line;
}

/** Longer story for the same picked line. */
export function priceCaseStory(caseId: number): string {
  const line = priceCaseScenario(caseId);
  return PRICE_CASE_STORIES[line] ?? line;
}
