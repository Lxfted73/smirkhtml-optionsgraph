/**
 * Short illustrative scenario lines for Price cases. The line is chosen from the
 * case number (seed offset 202) so targets and starts stay put. Each line must
 * fit the case's vol, days, rate, and dividend buckets.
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

/** Illustrative scenario line for a Price case number. Deterministic; does not change the target. */
export function priceCaseScenario(caseId: number): string {
  const tones = tonesOf(priceInputs(caseId));
  const pool = eligibleScenarios(tones);
  if (!pool.length) {
    throw new Error(`No Price scenario fits case ${caseId} (${tones.vol}, ${tones.days}, ${tones.rate}, ${tones.div})`);
  }
  const rand = rng(caseId * 1000 + PRICE_SCENARIO_OFFSET);
  return pool[Math.floor(rand() * pool.length)]!.line;
}
