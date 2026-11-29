/**
 * Scenario-aware slider names for the Price page. Generic labels are the
 * fallback when no teaching preset and no named case story is active.
 * Symbols (S, K, r, q, σ, T) stay in the label either way.
 */
export type PriceNounKey = "spot" | "vol" | "days" | "rate" | "div" | "strike";

export type PriceNouns = {
  /** Short name of the underlying, or null when the labels stay generic. */
  underlying: string | null;
  labels: Record<PriceNounKey, string>;
  /** Overrides for the slider definition term and first sentence. */
  terms: Partial<Record<PriceNounKey, { term: string; definition: string }>>;
};

const SYM: Record<PriceNounKey, string> = {
  spot: "S",
  vol: "σ",
  days: "T",
  rate: "r",
  div: "q",
  strike: "K/F",
};

function labels(parts: Record<PriceNounKey, string>): Record<PriceNounKey, string> {
  return {
    spot: `${parts.spot} (${SYM.spot})`,
    vol: `${parts.vol} (${SYM.vol})`,
    days: `${parts.days} (${SYM.days})`,
    rate: `${parts.rate} (${SYM.rate})`,
    div: `${parts.div} (${SYM.div})`,
    strike: `${parts.strike} (${SYM.strike})`,
  };
}

export const GENERIC_PRICE_NOUNS: PriceNouns = {
  underlying: null,
  labels: labels({
    spot: "Spot",
    vol: "ATM vol",
    days: "Days to expiry",
    rate: "Rate",
    div: "Dividend yield",
    strike: "Strike, percent of forward",
  }),
  terms: {},
};

function named(
  underlying: string,
  parts: Partial<Record<PriceNounKey, string>>,
  termDefs: PriceNouns["terms"] = {},
): PriceNouns {
  const base = {
    spot: `${underlying} price`,
    vol: `${underlying} implied vol`,
    days: "Days to expiry",
    rate: "Rate",
    div: `${underlying} dividend yield`,
    strike: "Strike, percent of forward",
    ...parts,
  };
  return { underlying, labels: labels(base), terms: termDefs };
}

const FUTURES_DIV = {
  div: {
    term: "Implied yield, q",
    definition:
      "On a futures option the underlying already is a futures, so q is set equal to the rate r and the forward sits on the futures price (F = S).",
  },
} satisfies PriceNouns["terms"];

/** Noun packs used by teaching presets and by seeded Price case stories. */
export const NOUN_PACKS = {
  generic: GENERIC_PRICE_NOUNS,
  bluechip: named("Blue-chip", { spot: "Blue-chip share price" }),
  utility: named("Utility", {
    spot: "Utility share price",
    div: "Utility dividend yield",
    vol: "Utility implied vol",
  }),
  staple: named("Consumer staple", {
    spot: "Staple share price",
    div: "Staple dividend yield",
  }),
  growth: named("Growth-tech", {
    spot: "Growth-tech share price",
    div: "Growth-tech dividend yield",
    days: "Days to expiry",
  }, {
    div: {
      term: "Dividend yield, q",
      definition: "This growth name pays no (or almost no) dividend, so q is near zero and the forward sits at or above spot.",
    },
  }),
  "high-div": named("High-dividend stock", { div: "Dividend yield" }),
  reit: named("REIT", { spot: "REIT share price", div: "REIT dividend yield" }),
  earnings: named("Stock", {
    days: "Days until earnings",
    vol: "Event implied vol",
  }, {
    days: {
      term: "Time until earnings, T",
      definition: "Calendar days until the earnings print, which is also the option’s expiry in this teaching setup. T is days ÷ 365.",
    },
  }),
  meme: named("Meme stock", { spot: "Meme share price", vol: "Meme implied vol", days: "Days to expiry" }),
  biotech: named("Biotech", {
    spot: "Biotech share price",
    vol: "Catalyst implied vol",
    days: "Days until the catalyst",
    div: "Biotech dividend yield",
  }),
  airline: named("Airline", { spot: "Airline share price", vol: "Airline implied vol" }),
  bank: named("Bank", { spot: "Bank share price", div: "Bank dividend yield" }),
  chip: named("Semiconductor", { spot: "Chip-stock price", vol: "Chip implied vol" }),
  energy: named("Energy name", { spot: "Energy share price", vol: "Energy implied vol" }),
  miner: named("Gold miner", { spot: "Gold-miner share price", vol: "Miner implied vol" }),
  software: named("Software name", { spot: "Software share price", vol: "Software implied vol" }),
  index: named("Equity index", { spot: "Index level", div: "Index dividend yield", vol: "Index implied vol" }),
  "gold-futures": named("Gold futures", {
    spot: "Gold futures price",
    vol: "Gold implied vol",
    div: "Implied yield, equal to the rate",
    rate: "Funding rate",
  }, FUTURES_DIV),
  "crude-futures": named("Crude futures", {
    spot: "Crude futures price",
    vol: "Crude implied vol",
    div: "Implied yield, equal to the rate",
    rate: "Funding rate",
  }, FUTURES_DIV),
  leap: named("Stock", { days: "Days to expiry (LEAP)" }),
  "index-leap": named("Equity index", {
    spot: "Index level",
    div: "Index dividend yield",
    vol: "Index implied vol",
    days: "Days to expiry (LEAP)",
  }),
  "high-rate": named("Stock", { rate: "Policy rate" }),
  "zero-rate": named("Stock", { rate: "Near-zero policy rate" }),
  "week-expiry": named("Stock", { days: "Days to expiry" }),
} as const;

export type NounPackId = keyof typeof NOUN_PACKS;

export function nounsOf(id: NounPackId | null | undefined): PriceNouns {
  if (!id) return GENERIC_PRICE_NOUNS;
  return NOUN_PACKS[id] ?? GENERIC_PRICE_NOUNS;
}

/** Teaching-preset id → noun pack. */
export const PRESET_NOUNS: Record<string, NounPackId> = {
  "calm-blue-chip": "bluechip",
  "low-vol-utility": "utility",
  "consumer-staple": "staple",
  "growth-tech": "growth",
  "high-dividend": "high-div",
  reit: "reit",
  "earnings-week": "earnings",
  "pre-earnings": "earnings",
  "meme-high-iv": "meme",
  "biotech-catalyst": "biotech",
  "airline-turbulence": "airline",
  "deep-itm-call": "bluechip",
  "deep-itm-put": "bluechip",
  "close-otm-put": "bluechip",
  "otm-lottery": "bluechip",
  "parity-view": "bluechip",
  "week-to-expiry": "week-expiry",
  "leap-180": "leap",
  "year-leap": "leap",
  "high-rate-2023": "high-rate",
  "zero-rate-era": "zero-rate",
  "index-atm": "index",
  "index-leap": "index-leap",
  "gold-futures": "gold-futures",
  "crude-futures": "crude-futures",
};

/** Seeded Price case-scenario line → noun pack. */
export const CASE_LINE_NOUNS: Record<string, NounPackId> = {
  "Utility, quiet month": "utility",
  "Consumer staple, calm tape": "staple",
  "Blue-chip, quiet month": "bluechip",
  "Index, ordinary month": "index",
  "Bank, ordinary month": "bank",
  "Semiconductor, ordinary month": "chip",
  "Energy name, ordinary month": "energy",
  "Chip stock before earnings": "chip",
  "Software name, earnings month": "software",
  "Biotech, event month": "biotech",
  "Airline, high-vol month": "airline",
  "Gold miner, eventful month": "miner",
  "Blue-chip, long-dated LEAP": "leap",
  "Index LEAP": "index-leap",
  "Growth-name LEAP": "growth",
  "High-vol LEAP": "leap",
  "High-rate 2023, ordinary name": "high-rate",
  "Zero-rate era, equity": "zero-rate",
  "Bank after rate decision": "bank",
  "REIT, ordinary month": "reit",
};

/**
 * Short decision consequences for a teaching setup. Educational only; not advice.
 * Tied to the levers of that scenario, never to a hidden case target.
 */
export const PRESET_NOTES: Record<string, string> = {
  "calm-blue-chip": "Quiet vol keeps a long call or put cheaper, but the option will not move much unless the stock does. A modest fee can still decay if nothing happens.",
  "low-vol-utility": "A high dividend pulls the forward down, which makes calls cheaper and puts dearer than on a low-yield name. Income is in the stock, not in the call.",
  "consumer-staple": "A calm staple does not usually need a rich option. If the fee looks high anyway, the vol may be pricing a scare the name does not usually see.",
  "growth-tech": "With little or no dividend the forward sits above spot, which supports the call a bit. Growth names can still gap, so the fee is paying for that room to run.",
  "high-dividend": "The high yield lowers the forward, so calls get cheaper and puts get dearer. A covered call collects the fee but still gives up the dividend if you are assigned.",
  reit: "REIT yields often outrun the rate, so the forward sits below spot and puts sit richer than they would on a low-yield name. Calls are the cheaper side of that carry.",
  "earnings-week": "High implied vol makes buying a straight call or put expensive for a one-week window. A spread can cap the fee; after the print, that vol often falls and long premium can shrink even if you were right on direction.",
  "pre-earnings": "The event is still inside the life of the option, so the fee is rich. A week or two of time also means the option can lose value quickly once the date passes.",
  "meme-high-iv": "Very high IV makes long calls and puts pricey, so a spread or a smaller size is the usual way to keep the fee in check. The same rich vol is what a premium seller is being paid to take.",
  "biotech-catalyst": "A binary event can make a long option look cheap after a large move, or worthless if the move never comes. The fee is paying for that fork, not for a smooth drift.",
  "airline-turbulence": "High vol lifts both the call and the put, so buying one side outright is expensive. Spreads or relative value versus a quieter name are the usual ways to use that tape.",
  "deep-itm-call": "A deep in-the-money call already behaves almost like owning the stock: most of its value is intrinsic, and extra vol adds less than it would at the money. You pay stock-like dollars for stock-like exposure.",
  "deep-itm-put": "A deep in-the-money put already behaves almost like a short stock position. Most of the value is intrinsic, so it will not cheapen much if vol falls, and it still ties up a lot of premium.",
  "close-otm-put": "A put just below the forward is a common downside hedge: cheaper than the at-the-money put, but it only starts to pay after a modest drop. You are choosing a deductible, not avoiding the fee entirely.",
  "otm-lottery": "A far out-of-the-money call is cheap because it needs a large move to pay off. Most of the time the fee is spent; the chance of a windfall is already in the price.",
  "parity-view": "The gap between the call and the put at the same strike is fixed by carry, not by vol. If one side looks cheap, parity says the other side should look cheap too, or something in the quote is off.",
  "week-to-expiry": "With only a few days left, time decay is fast. A long option needs a move soon, or the fee fades even if the view is eventually right.",
  "leap-180": "A longer window makes the fee larger, but the option also has more time to be right. You are paying for that room; a short-dated option on the same name would be cheaper and would decay faster.",
  "year-leap": "A one-year option has a large time value, so it costs more up front and moves more slowly day to day than a one-month option. It can still lose value if vol falls or the move never comes.",
  "high-rate-2023": "A higher rate lifts the forward, so the at-the-money strike sits further above spot. Calls struck at today’s stock price are then slightly in the money versus the forward; puts are slightly out.",
  "zero-rate-era": "When the rate is near zero and the stock still pays a dividend, the forward sits below spot. That carry cheapens calls and supports puts, the opposite of a high-rate year.",
  "index-atm": "Index vol is usually quieter than a single stock, so a long index option is often a cheaper hedge per unit of notional, but it will not pay off a name-specific shock.",
  "index-leap": "A long-dated index option is a slower, more expensive way to keep a market view on. Time works for you if you need the year, and against you if you only needed a month.",
  "gold-futures": "On a futures option, q equals r, so the forward sits on the futures price and there is no extra dividend carry to lean on. The fee is almost all vol and time.",
  "crude-futures": "Crude options are often rich in vol, which makes outright long premium expensive. Because q equals r, the forward equals the futures price; the fee is not being helped or hurt by a dividend.",
};

/** Things to note for seeded Price case lines. Same educational framing; no case answers. */
export const CASE_LINE_NOTES: Record<string, string> = {
  "Utility, quiet month": "A quiet utility with a real yield makes calls cheaper and puts a little dearer. You are not paying for a shock the name is not pricing.",
  "Consumer staple, calm tape": "A calm staple usually does not justify a rich option. If you buy one, you are paying for insurance the tape is not already advertising.",
  "Blue-chip, quiet month": "In a quiet month the fee stays modest. A long option needs a reason to move, or time will do most of the work against it.",
  "Index, ordinary month": "Ordinary index vol makes a broad hedge cheaper than the same notionals in single names, but it will not cover a stock-specific gap.",
  "Bank, ordinary month": "A bank still pays a dividend, so the forward sits a little off spot. Ordinary vol means the fee is not pricing a crisis.",
  "Semiconductor, ordinary month": "Chip names often have a thin yield, which supports the call a little. In an ordinary month you are not yet paying event vol.",
  "Energy name, ordinary month": "Energy can jump, but this tape is priced as ordinary. A cheap-looking option may only be cheap because the shock is not in the window.",
  "Chip stock before earnings": "The print is still in the life of the option, so the fee is rich. After the event, implied vol often falls and a long call or put can shrink even if the direction was right. Spreads cap that fee.",
  "Software name, earnings month": "Event vol makes outright long premium expensive for a short window. A spread, or waiting until the print is outside the option, changes the fee you actually pay.",
  "Biotech, event month": "A catalyst can make a long option feel cheap after a large move, or expire worthless. The fee is the price of that fork.",
  "Airline, high-vol month": "High vol lifts both sides, so buying one wing outright is expensive. That same rich fee is what a premium seller is being paid.",
  "Gold miner, eventful month": "An eventful miner often carries rich vol, which makes a straight call or put costly. The fee is paying for a metal or news move, not for a quiet grind.",
  "Blue-chip, long-dated LEAP": "The longer window makes the fee larger, but you also have more time to be right. A one-month option on the same name would be cheaper and would decay faster.",
  "Index LEAP": "A long-dated index option costs more up front and moves more slowly than a one-month hedge. You are paying for the year, not for a single meeting.",
  "Growth-name LEAP": "A growth LEAP with a thin yield gets a small lift in the forward. You are still paying a lot of time value for a long view.",
  "High-vol LEAP": "Rich vol and a long window stack, so the fee can be very large. A spread, or a shorter time to expiry, is the usual way to keep that cost in check.",
  "High-rate 2023, ordinary name": "A higher rate lifts the forward, so a call struck at today’s spot is a little in the money versus F, and the matching put is a little out.",
  "Zero-rate era, equity": "With the rate near zero and a dividend still paid, the forward sits below spot. That carry cheapens calls and supports puts.",
  "Bank after rate decision": "A rate decision can move a bank, but it also reprints the carry. Check whether the fee is paying for vol, for a new forward, or for both.",
  "REIT, ordinary month": "A high REIT yield pulls the forward down, which makes calls cheaper and puts dearer. The income is in the shares, not in the call.",
};

export function presetNouns(presetId: string | null | undefined): PriceNouns {
  if (!presetId) return GENERIC_PRICE_NOUNS;
  return nounsOf(PRESET_NOUNS[presetId]);
}

export function presetNote(presetId: string | null | undefined): string | null {
  if (!presetId) return null;
  return PRESET_NOTES[presetId] ?? null;
}

export function caseLineNouns(line: string | null | undefined): PriceNouns {
  if (!line) return GENERIC_PRICE_NOUNS;
  return nounsOf(CASE_LINE_NOUNS[line]);
}

export function caseLineNote(line: string | null | undefined): string | null {
  if (!line) return null;
  return CASE_LINE_NOTES[line] ?? null;
}
