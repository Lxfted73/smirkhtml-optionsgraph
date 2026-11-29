/**
 * Seeded 2–3 sentence stories for Forward, Delta, IV, and Smile cases.
 * Offset 202 on each page (independent of the other pages). Does not change
 * targets. Does not print the answer or the exact target value.
 *
 * Stories read the LIVE case (case-live.ts), after its constraint: a futures Forward
 * case targets F = S, an earnings case is 7 days, an ATM-call IV case quotes K = F.
 * Reading the raw draw made 33186 say "the forward should sit above spot" on a
 * futures case. "Time to expiry" is used instead of "tenor" (undefined on the pages).
 */
import { caseConstraint, hasKind } from "./case-constraints.ts";
import { deltaLiveCase, forwardLiveCase, ivLiveCase, smileLiveCase } from "./case-live.ts";
import type { SmileShape } from "./smile-lesson.ts";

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

const FUTURES_UNDERLYING = [
  "This case is a futures option on an index",
  "This case is a futures option on a commodity",
  "This case is a futures option on a bond-like contract",
  "This case is a futures option on a stock index",
] as const;

const FORWARD_UNDERLYING = [
  "This case is an ordinary stock",
  "This case is a blue-chip name",
  "This case is an equity-index book",
  "This case is a dividend-paying share",
] as const;

export function forwardCaseStory(caseId: number): string {
  const live = forwardLiveCase(caseId);
  const input = live.input;
  if (hasKind(live.constraint, "futures")) {
    // q = r, so F = S whatever the time to expiry: say so instead of a carry direction.
    const name = pick(caseId, FUTURES_UNDERLYING);
    return `${name}. Rate and time to expiry are held, and the yield is the lever. With q = r there is no net carry, so the forward should sit right at spot. Find the yield that makes that true.`;
  }
  const name = pick(caseId, FORWARD_UNDERLYING);
  const tenor =
    daysBucket(input.days) === "short"
      ? "The time to expiry is short (a month or less). Rates are per year, so only a small slice of a year’s carry builds up."
      : daysBucket(input.days) === "longer"
        ? "The time to expiry is four months or more, so a bigger slice of the yearly carry shows up in the forward."
        : "The time to expiry is one to four months, so about a twelfth to a third of a year’s carry builds up.";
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
  const input = deltaLiveCase(caseId).input;
  const name = pick(caseId, DELTA_UNDERLYING);
  const tenor =
    daysBucket(input.days) === "short"
      ? "The time to expiry is short (a month or less), so a 25-delta strike usually sits closer to the forward."
      : daysBucket(input.days) === "longer"
        ? "The time to expiry is four months or more, so a 25-delta put can sit further from the forward."
        : "The time to expiry is one to four months, so the 25-delta put should sit a familiar distance from the forward.";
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
  const input = ivLiveCase(caseId).input;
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
      ? "The time to expiry is short (a month or less)."
      : daysBucket(input.days) === "longer"
        ? "The time to expiry is four months or more."
        : "The time to expiry is one to four months.";
  const smile =
    input.level >= 3
      ? "The market price already embeds a smile, so the vol that matches it may not be the at-the-money vol."
      : "The smile is held flat, so one vol prices this call.";
  return `${name}. ${where} ${tenor} ${smile} Find the implied vol that makes the model price match the market price.`;
}

/** Smile stories follow the case shape (smile-lesson.ts), so the story says why the curve bends. */
export const SMILE_SHAPE_STORY: Record<SmileShape, { names: readonly string[]; why: string }> = {
  flat: {
    names: ["A sleepy utility stock", "A large, steady consumer name", "A quiet index week"],
    why: "Nothing special is expected, so every strike trades at the same vol and the curve is a flat line. Only its height, the ATM level, is in question.",
  },
  crash: {
    names: ["An equity index after a sharp sell-off", "A bank stock during credit worries", "A stock market in a crash scare"],
    why: "Holders want protection, so puts below the forward are in demand and their vols climb. That is downside skew: the left side of the curve sits higher.",
  },
  drought: {
    names: ["Wheat futures during a drought scare", "Coffee futures after a frost warning", "Corn futures in a dry summer"],
    why: "Buyers fear a price spike, so calls above the forward are in demand. That is upside skew: the right side of the curve sits higher.",
  },
  event: {
    names: ["A software name with earnings inside this expiry", "A biotech waiting on a trial result", "A retailer ahead of its holiday sales report"],
    why: "A big move is likely but its direction is not, so both wings are bid. That is curvature: the curve bends up at both ends.",
  },
  balanced: {
    names: ["A currency pair before a central-bank meeting", "A stock with a merger vote pending"],
    why: "A jump up and a drop are feared about equally, so the two 25Δ wings should cost the same vol while the curve still bends.",
  },
};

/** Names that fit a futures option or an earnings date, so the story and the constraint line agree. */
const SMILE_FUTURES_NAMES: Record<SmileShape, readonly string[]> = {
  flat: ["Gold futures in a quiet month", "Treasury futures in a calm week"],
  crash: ["Equity index futures after a sharp sell-off", "Stock index futures in a crash scare"],
  drought: SMILE_SHAPE_STORY.drought.names,
  event: ["Crude oil futures before a supply meeting", "Natural gas futures before a storm forecast"],
  balanced: ["Currency futures before a central-bank meeting"],
};
const SMILE_EARNINGS_NAMES: Record<SmileShape, readonly string[]> = {
  flat: ["A retailer with earnings inside this expiry", "A software name before its earnings"],
  crash: ["A bank stock with earnings inside this expiry, amid credit worries", "A chip maker reporting inside this expiry after a sell-off"],
  drought: SMILE_SHAPE_STORY.crash.names,
  event: SMILE_SHAPE_STORY.event.names,
  balanced: ["A stock with earnings and a merger vote inside this expiry"],
};

export function smileCaseStory(caseId: number): string {
  const live = smileLiveCase(caseId);
  const story = SMILE_SHAPE_STORY[live.shape];
  const futures = hasKind(live.constraint, "futures");
  const earnings = hasKind(live.constraint, "earnings");
  const names = futures
    ? SMILE_FUTURES_NAMES[live.shape]
    : earnings
      ? SMILE_EARNINGS_NAMES[live.shape]
      : story.names;
  const why =
    earnings && live.shape === "flat"
      ? "Earnings raise the whole level, but this first case keeps the curve flat: one vol for every strike. Only its height, the ATM level, is in question."
      : story.why;
  return `${pick(caseId, names)}. ${why}`;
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
