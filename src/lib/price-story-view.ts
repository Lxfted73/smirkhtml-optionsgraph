/**
 * One place that decides ALL Price case wording for a story choice: the case-card story, the
 * constraint line, the slider/held-list nouns, the lever hints’ tale and the Story paragraph.
 *
 * - "random" (default): the case picks. A futures case picks a commodity or FX business (seeded),
 *   so no equity story ever sits next to “futures, q = r”. Other cases keep the seeded equity
 *   scenario line, chosen from the LIVE case’s tones (after its constraint).
 * - A named story rewrites everything to that business, consistent with the live constraint.
 *
 * Text only: the case numbers, band, locks and solvability never depend on the choice.
 */
import { hasKind } from "./case-constraints.ts";
import { priceLiveCase } from "./case-live.ts";
import {
  PRICE_CASE_STORIES,
  eligibleScenarios,
  pickPriceScenario,
  tonesOf,
} from "./price-case-scenarios.ts";
import { TALES, TALE_ORDER, fillTime, taleLabel, type Tale } from "./price-stories.ts";
import { GENERIC_PRICE_NOUNS, caseLineNote, caseLineNouns, type PriceNouns } from "./scenario-nouns.ts";

export type TaleChoice = "random" | Tale;
export const TALE_CHOICES: readonly TaleChoice[] = ["random", ...TALE_ORDER];

export function taleChoiceLabel(choice: TaleChoice): string {
  return choice === "random" ? "Random (the case picks)" : taleLabel(choice);
}

export type PriceCaseText = {
  /** The tale the lever hints and Story paragraph use. */
  tale: Tale;
  /** Seeded equity scenario line, or null when a business story is in charge. */
  line: string | null;
  story: string;
  constraintLine: string;
  nouns: PriceNouns;
  note: string | null;
  futures: boolean;
};

/** Businesses that make sense on a futures-style quote (q = r): commodities and FX. */
export const FUTURES_TALES: readonly Tale[] = ["mill", "airline", "roaster", "farmer", "importer", "power", "metals"];

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const SYM = { spot: "S", vol: "σ", days: "T", rate: "r", div: "q", strike: "K/F" } as const;

type TaleBits = { who: string; asset: string; Asset: string; need: string; wild: string; yieldName: string };

function bits(tale: Exclude<Tale, "stock">): TaleBits {
  if (tale === "mill") {
    return {
      who: "the feed mill",
      asset: "corn",
      Asset: "Corn",
      need: "A feed mill has already sold feed at a fixed price and still has to buy the corn",
      wild: "a crop report",
      yieldName: "stored grain",
    };
  }
  // Labels and “X is quoted” read better with the singular currency name.
  if (tale === "importer") return { ...TALES[tale], Asset: "Euro" };
  return TALES[tale];
}

function taleNouns(tale: Tale, futures: boolean): PriceNouns {
  const futuresDiv = {
    div: {
      term: "Implied yield, q",
      definition:
        "On a futures-style quote the underlying already is a futures price, so q is set equal to the rate r and the forward sits on it (F = S).",
    },
  };
  if (tale === "stock") {
    const parts = futures
      ? { spot: "Index futures price", vol: "Index implied vol", div: "Implied yield, equal to the rate", underlying: "Stock-index futures" }
      : { spot: "Share price", vol: "Stock implied vol", div: "Dividend yield", underlying: "Stock" };
    return {
      underlying: parts.underlying,
      labels: {
        spot: `${parts.spot} (${SYM.spot})`,
        vol: `${parts.vol} (${SYM.vol})`,
        days: `Days to expiry (${SYM.days})`,
        rate: `${futures ? "Funding rate" : "Rate"} (${SYM.rate})`,
        div: `${parts.div} (${SYM.div})`,
        strike: `Strike, percent of forward (${SYM.strike})`,
      },
      terms: futures ? futuresDiv : {},
    };
  }
  const b = bits(tale);
  const fx = tale === "importer";
  const div = futures
    ? "Implied yield, equal to the rate"
    : fx
      ? "Euro interest rate"
      : `${b.yieldName.charAt(0).toUpperCase()}${b.yieldName.slice(1)} yield`;
  return {
    underlying: b.Asset,
    labels: {
      spot: `${futures ? `${b.Asset} futures price` : fx ? "Euro price in dollars" : `${b.Asset} price`} (${SYM.spot})`,
      vol: `${b.Asset} implied vol (${SYM.vol})`,
      days: `Days to expiry (${SYM.days})`,
      rate: `${futures ? "Funding rate" : "Dollar rate"} (${SYM.rate})`,
      div: `${div} (${SYM.div})`,
      strike: `Strike, percent of forward (${SYM.strike})`,
    },
    terms: futures
      ? futuresDiv
      : {
          div: {
            term: fx ? "Euro interest rate, q" : "Carry yield, q",
            definition: fx
              ? "For a currency, q is the foreign (euro) interest rate: holding euros earns it, just as a dividend pays a shareholder."
              : `For ${b.asset}, q stands for what holding ${b.yieldName} earns or saves (its convenience yield), net of storage.`,
          },
        },
  };
}

/** Rewrite constraint wording that names equity things (earnings, dividends) for a business story. */
function constraintFor(line: string, tale: Tale, kinds: { earnings: boolean; futures: boolean }): string {
  if (tale === "stock") {
    return kinds.futures
      ? line.replace(
          "This is a futures option, so the yield matches the rate (q = r) and the forward equals spot.",
          "This case is quoted on stock-index futures, so the yield matches the rate (q = r) and the forward equals spot.",
        )
      : line;
  }
  const b = bits(tale);
  let out = line;
  if (kinds.earnings)
    out = out.replace(
      "Earnings are in 7 days, so time is locked short and the tape is priced for a jump.",
      `A big ${lower(b.Asset)} event (think ${b.wild}) is 7 days out, so time is locked short and the tape is priced for a jump.`,
    );
  if (kinds.futures)
    out = out.replace(
      "This is a futures option, so the yield matches the rate (q = r) and the forward equals spot.",
      `${tale === "importer" ? "The euro" : b.Asset} is quoted here as a futures price, so the yield matches the rate (q = r) and the forward equals spot.`,
    );
  return out.replace(/the dividend/g, "the yield");
}

function taleStory(tale: Tale, futures: boolean, days?: number): string {
  if (tale === "stock") {
    return futures
      ? "This case is a buyer who wants stock-index exposure later and is quoted on index futures. Find the at-the-money call fee for that right."
      : "This case is a buyer who wants shares later, near the price the market already expects. Find the at-the-money call fee for that right.";
  }
  const b = bits(tale);
  const quote = futures ? ` ${tale === "importer" ? "The euro" : b.Asset} is quoted here as a futures price.` : "";
  return `${fillTime(b.need, days)}.${quote} Find the at-the-money call fee ${b.who} would pay for the right to buy ${b.asset} at expiry.`;
}

function scenarioLineLive(caseId: number): string {
  const live = priceLiveCase(caseId);
  const pool = eligibleScenarios(tonesOf(live.input));
  if (!pool.length) return pickPriceScenario(caseId).line;
  const rand = rng(caseId * 1000 + 202);
  return pool[Math.floor(rand() * pool.length)]!.line;
}

/** The seeded business for a futures case under Random. */
export function randomFuturesTale(caseId: number): Tale {
  const rand = rng(caseId * 1000 + 606);
  return FUTURES_TALES[Math.min(FUTURES_TALES.length - 1, Math.floor(rand() * FUTURES_TALES.length))]!;
}

export function priceCaseText(caseId: number, choice: TaleChoice): PriceCaseText {
  const live = priceLiveCase(caseId);
  const futures = hasKind(live.constraint, "futures");
  const earnings = hasKind(live.constraint, "earnings");
  if (choice === "random" && !futures) {
    const line = scenarioLineLive(caseId);
    return {
      tale: "stock",
      line,
      story: PRICE_CASE_STORIES[line] ?? line,
      constraintLine: live.constraint.line,
      nouns: caseLineNouns(line),
      note: caseLineNote(line),
      futures,
    };
  }
  const tale: Tale = choice === "random" ? randomFuturesTale(caseId) : choice;
  return {
    tale,
    line: null,
    story: taleStory(tale, futures, live.input.days),
    constraintLine: constraintFor(live.constraint.line, tale, { earnings, futures }),
    nouns: taleNouns(tale, futures),
    note: null,
    futures,
  };
}

/** Free practice (case off): the chosen tale’s nouns, or the generic ones under Random. */
export function practiceNouns(choice: TaleChoice): PriceNouns {
  return choice === "random" ? GENERIC_PRICE_NOUNS : taleNouns(choice, false);
}

/** Short held-list label: the noun without its symbol. */
export function shortNoun(label: string): string {
  return label.replace(/\s*\([^)]*\)\s*$/, "");
}


/** Task line for the case card, in the chosen story’s nouns. */
type PriceLeverName = "spot" | "vol" | "days" | "rate" | "div";
export const PRICE_LEVEL_HELD: Record<1 | 2 | 3 | 4 | 5, readonly PriceLeverName[]> = {
  1: ["spot", "days", "rate", "div"],
  2: ["days", "rate", "div"],
  3: ["rate", "div"],
  4: ["div"],
  5: [],
};

function listWords(words: string[]): string {
  if (words.length <= 1) return words.join("");
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(", ")}, and ${words[words.length - 1]}`;
}

/**
 * The task line names exactly which levers move and which are held, from the level's holds plus the
 * live case's extra holds (earnings hold days and from L3 vol, rate shock holds rate, futures hold the
 * yield). The strike is a readout on Price, not a lever, so a strike hold is not listed.
 */
export function priceTaskLine(
  level: 1 | 2 | 3 | 4 | 5,
  nouns: PriceNouns,
  extraHolds: readonly string[] = [],
): string {
  const divLabel = shortNoun(nouns.labels.div);
  const word: Record<PriceLeverName, string> = {
    spot: lower(shortNoun(nouns.labels.spot)),
    vol: lower(shortNoun(nouns.labels.vol)),
    days: "days",
    rate: "rate",
    div: /equal to the rate/.test(divLabel) ? "implied yield" : lower(divLabel),
  };
  const order: PriceLeverName[] = ["spot", "vol", "days", "rate", "div"];
  const heldSet = new Set<string>([...PRICE_LEVEL_HELD[level], ...extraHolds]);
  const free = order.filter((k) => !heldSet.has(k)).map((k) => word[k]);
  const held = order.filter((k) => heldSet.has(k)).map((k) => word[k]);
  const moves =
    free.length === 1
      ? `Only ${free[0]} moves.`
      : free.length === order.length
        ? "No lever is held. All five move."
        : `${upper(listWords(free))} move.`;
  const stays = held.length ? ` ${upper(listWords(held))} ${held.length === 1 ? "stays" : "stay"} held.` : "";
  const rare =
    level === 4
      ? " A rare but plausible setup: rate and vol sit about 2 standard deviations from normal."
      : level === 5
        ? ` Each lever stays inside its level-5 range, because the book still has to be one a manager would look at. A rarer but plausible setup: rate, ${word.div}, and vol sit about 3 standard deviations from normal.`
        : "";
  return `${moves}${stays}${rare}`;
}

/** First use of “fee” on Price: defined once, on the case card. */
export const FEE_DEFINITION = "The fee (premium) is what the option buyer pays up front for the right.";

/** Shown wherever the Breakeven (K + fee) target appears. */
export const BREAKEVEN_LINE =
  "Breakeven = strike + fee for a call (strike − fee for a put): the price at expiry where the buyer’s payoff just covers the fee.";
