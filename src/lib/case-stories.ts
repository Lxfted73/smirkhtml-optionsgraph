/**
 * Seeded 2–3 sentence stories for Forward, Delta, IV, and Smile cases.
 * Offset 202 on each page (independent of the other pages). Does not change
 * targets. Does not print the answer or the exact target value.
 */
import { caseConstraint } from "./case-constraints.ts";
import {
  deltaInputs,
  forwardInputs,
  ivInputs,
  smileInputs,
} from "./cases.ts";

export const STORY_OFFSET = 202;

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(caseId: number, pool: readonly T[]): T {
  const rand = rng(caseId * 1000 + STORY_OFFSET);
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
}

function daysBucket(days: number): "short" | "term" | "longer" {
  if (days <= 30) return "short";
  if (days >= 120) return "longer";
  return "term";
}

function volBucket(vol: number): "calm" | "ordinary" | "rich" {
  if (vol < 20) return "calm";
  if (vol > 30) return "rich";
  return "ordinary";
}

function carryBucket(rate: number, div: number): "above" | "below" | "flat" {
  if (Math.abs(rate - div) < 0.2) return "flat";
  return rate > div ? "above" : "below";
}

const FORWARD_UNDERLYING = [
  "This case is an ordinary stock",
  "This case is a blue-chip name",
  "This case is an equity-index book",
  "This case is a dividend-paying share",
] as const;

export function forwardCaseStory(caseId: number): string {
  const input = forwardInputs(caseId);
  const name = pick(caseId, FORWARD_UNDERLYING);
  const tenor =
    daysBucket(input.days) === "short"
      ? "The window is short, so carry does not have long to build."
      : daysBucket(input.days) === "longer"
        ? "The window is longer, so even a modest carry has room to show up in the forward."
        : "The tenor is a typical term, long enough for carry to matter but not a full-year stretch.";
  const carry = carryBucket(input.ratePct, input.divPct);
  const why =
    carry === "flat"
      ? "The rate and the yield are close, so the forward should sit near spot."
      : carry === "above"
        ? "The rate outruns the yield, so the forward should sit above spot."
        : "The yield outruns the rate, so the forward should sit below spot.";
  return `${name}. ${tenor} ${why} Find the forward that goes with that carry.`;
}

const DELTA_UNDERLYING = [
  "This case is an equity name",
  "This case is a typical listed stock",
  "This case is an index-like book",
  "This case is a single-name option",
] as const;

export function deltaCaseStory(caseId: number): string {
  const input = deltaInputs(caseId);
  const name = pick(caseId, DELTA_UNDERLYING);
  const tenor =
    daysBucket(input.days) === "short"
      ? "The option does not have long to live, so a 25-delta strike usually sits closer to the forward."
      : daysBucket(input.days) === "longer"
        ? "The window is longer, so a 25-delta put can sit further from the forward."
        : "The tenor is a middling term, so the 25-delta put should sit a familiar distance from the forward.";
  const vol =
    volBucket(input.atmPct) === "rich"
      ? "Vol is rich, which also pushes that strike further away."
      : volBucket(input.atmPct) === "calm"
        ? "Vol is calm, which keeps that strike closer in."
        : "Vol is in an ordinary range.";
  const slope =
    input.slope <= -0.7
      ? "The smirk is on the steep side, so downside strikes carry more vol."
      : input.slope >= -0.15
        ? "The slope is mild, so the smile is not leaning hard on the downside."
        : "The slope is a typical equity smirk.";
  return `${name}. ${tenor} ${vol} ${slope} Find the 25-delta put as a share of the forward.`;
}

export function ivCaseStory(caseId: number): string {
  const input = ivInputs(caseId);
  const strike = input.strikes[0] ?? 100;
  const name = pick(caseId, [
    "This case is a listed name",
    "This case is an ordinary stock",
    "This case is a single-name option",
    "This case is an equity book",
  ]);
  const where =
    Math.abs(strike - 100) < 1e-9
      ? "The call is struck at the forward."
      : strike < 100
        ? "The call is struck below the forward, so it is already in the money."
        : "The call is struck above the forward, so it is out of the money.";
  const tenor =
    daysBucket(input.days) === "short"
      ? "The window is short."
      : daysBucket(input.days) === "longer"
        ? "The window is a longer tenor."
        : "The tenor is a typical term.";
  const smile =
    input.level >= 3
      ? "The market price already embeds a smile, so the vol that matches it may not be the at-the-money vol."
      : "The smile is held flat, so one vol prices this call.";
  return `${name}. ${where} ${tenor} ${smile} Find the implied vol that makes the model price match the market price.`;
}

export function smileCaseStory(caseId: number): string {
  const input = smileInputs(caseId);
  const name = pick(caseId, [
    "This case is an equity smile",
    "This case is a typical single-name smile",
    "This case is an index-like vol curve",
    "This case is a listed-option book",
  ]);
  const level =
    volBucket(input.atmPct) === "rich"
      ? "The at-the-money level is rich."
      : volBucket(input.atmPct) === "calm"
        ? "The at-the-money level is calm."
        : "The at-the-money level is ordinary.";
  const slope =
    input.slope <= -0.7
      ? "The slope leans clearly to the downside."
      : input.slope >= -0.15
        ? "The slope is mild, without a heavy smirk."
        : "The slope is a familiar equity smirk.";
  const wings =
    input.convexity >= 1
      ? "The wings have noticeable curvature."
      : "The curvature is modest.";
  return `${name}. ${level} ${slope} ${wings} Match the reads this level asks for.`;
}

export function pageCaseStory(page: "forward" | "delta" | "iv" | "smile", caseId: number): string {
  if (page === "forward") return forwardCaseStory(caseId);
  if (page === "delta") return deltaCaseStory(caseId);
  if (page === "iv") return ivCaseStory(caseId);
  return smileCaseStory(caseId);
}

/** Constraint line plus story, for the case card. */
export function caseCardCopy(
  page: "forward" | "price" | "delta" | "iv" | "smile",
  caseId: number,
  story: string,
): { story: string; constraint: string } {
  const constraint = caseConstraint(page, caseId, undefined).line;
  return { story, constraint };
}
