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
import { deltaTargetName } from "./delta-target.ts";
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

/**
 * Who the learner is quoting a forward for, and why they want one. Rotated by case number
 * (step 7 over the pool, so neighbouring case numbers never share a client). No market data is
 * invented: prices, rates and days all come from the live case.
 */
export type ForwardClient = {
  /** Counterparty, e.g. "a feed mill". */
  client: string;
  /** What the forward is on, e.g. "corn". */
  asset: string;
  /** Why they want it, e.g. "lock in what it pays for corn it must buy at expiry". */
  why: string;
  /** What the yield lever stands for on this asset. */
  yieldIs: string;
  sector: "commodity" | "energy" | "metal" | "fx" | "equity";
};

const COMMODITY_YIELD = (asset: string) => `what holding ${asset} earns or saves (its convenience yield)`;

export const FORWARD_CLIENTS: readonly ForwardClient[] = [
  { client: "a feed mill", asset: "corn", why: "lock in what it pays for corn it must buy at expiry", yieldIs: COMMODITY_YIELD("corn"), sector: "commodity" },
  { client: "an airline", asset: "jet fuel", why: "fix the fuel bill for flights it has already sold", yieldIs: COMMODITY_YIELD("fuel"), sector: "energy" },
  { client: "an importer that pays its supplier in euros", asset: "euros", why: "fix the dollar cost of an invoice due at expiry", yieldIs: "the euro interest rate", sector: "fx" },
  { client: "a pension fund", asset: "a stock-index basket", why: "set the price now for shares it will buy when new cash arrives", yieldIs: "the basket’s dividend yield", sector: "equity" },
  { client: "a wire maker", asset: "copper", why: "lock in the metal for cable it has already quoted", yieldIs: COMMODITY_YIELD("copper"), sector: "metal" },
  { client: "a coffee roaster", asset: "green coffee beans", why: "fix the cost of beans it will roast later", yieldIs: COMMODITY_YIELD("beans"), sector: "commodity" },
  { client: "a power utility", asset: "natural gas", why: "fix its fuel cost before the cold months", yieldIs: COMMODITY_YIELD("gas"), sector: "energy" },
  { client: "an exporter paid in yen", asset: "yen", why: "lock in what its yen receipts will be worth in dollars", yieldIs: "the yen interest rate", sector: "fx" },
  { client: "a jeweler", asset: "gold", why: "fix what it pays for gold it needs for orders already taken", yieldIs: "the gold lease rate", sector: "metal" },
  { client: "a family office", asset: "a dividend-paying utility share", why: "agree today on a price to sell shares at expiry", yieldIs: "the share’s dividend yield", sector: "equity" },
  { client: "a bakery chain", asset: "wheat", why: "set its flour cost ahead of time", yieldIs: COMMODITY_YIELD("wheat"), sector: "commodity" },
  { client: "a refiner", asset: "crude oil", why: "lock in the cost of oil it will process", yieldIs: COMMODITY_YIELD("oil"), sector: "energy" },
  { client: "a software firm with a supplier in Switzerland", asset: "Swiss francs", why: "fix the dollar cost of a franc payment due at expiry", yieldIs: "the Swiss franc interest rate", sector: "fx" },
  { client: "a car maker", asset: "aluminum", why: "fix the metal cost of parts it has already priced", yieldIs: COMMODITY_YIELD("aluminum"), sector: "metal" },
  { client: "a company buying back its own shares", asset: "its own stock", why: "set the price for shares it plans to buy at expiry", yieldIs: "the stock’s dividend yield", sector: "equity" },
  { client: "a chocolate maker", asset: "cocoa", why: "fix the cost of cocoa for next season’s bars", yieldIs: COMMODITY_YIELD("cocoa"), sector: "commodity" },
  { client: "a farm cooperative", asset: "soybeans", why: "lock in what its members get for a harvest sold at expiry", yieldIs: COMMODITY_YIELD("soybeans"), sector: "commodity" },
  { client: "a university endowment", asset: "a bank share", why: "agree a price today for shares it will buy at expiry", yieldIs: "the share’s dividend yield", sector: "equity" },
];

/** Neighbouring case numbers get different clients: index steps by 7 (coprime with the pool size). */
export function forwardClient(caseId: number): ForwardClient {
  const n = FORWARD_CLIENTS.length;
  return FORWARD_CLIENTS[(((caseId * 7) % n) + n) % n]!;
}

/** The role line: who the learner is, who the client is and why they want a forward. */
export function forwardRoleLine(caseId: number): string {
  const live = forwardLiveCase(caseId);
  const c = forwardClient(caseId);
  // Days are named only when the case holds them; a free days lever is part of the answer.
  const days = live.locks.days != null ? `${live.locks.days}-day ` : "";
  const futures = hasKind(live.constraint, "futures");
  const product = futures ? `a ${days}futures price on ${c.asset}` : `a ${days}forward on ${c.asset}`;
  return `You are a dealer quoting ${product} to ${c.client}, who wants to ${c.why}.`;
}

export function forwardCaseStory(caseId: number): string {
  const live = forwardLiveCase(caseId);
  const input = live.input;
  const c = forwardClient(caseId);
  const role = forwardRoleLine(caseId);
  if (hasKind(live.constraint, "futures")) {
    // q = r, so F = S whatever the time to expiry: say so instead of a carry direction.
    return `${role} It is quoted like a futures contract: rate and time to expiry are held, and the yield is the lever. Set q = r and there is no net carry, so the forward should sit right at spot. Find the yield that makes that true.`;
  }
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
  return `${role} Here the yield stands for ${c.yieldIs}. ${tenor} ${why} Find the fair forward for that carry.`;
}

const DELTA_UNDERLYING = [
  "This case is an equity name",
  "This case is a typical listed stock",
  "This case is an index-like book",
  "This case is a single-name option",
] as const;

export function deltaCaseStory(caseId: number): string {
  const live = deltaLiveCase(caseId);
  const input = live.input;
  const ask = live.ask;
  const name = pick(caseId, DELTA_UNDERLYING);
  const askName = deltaTargetName(ask);
  const side = ask.side === "put" ? "below" : "above";
  const tenor =
    daysBucket(input.days) === "short"
      ? `The time to expiry is short (a month or less), so the ${askName} strike usually sits closer to the forward.`
      : daysBucket(input.days) === "longer"
        ? `The time to expiry is four months or more, so the ${askName} strike can sit further ${side} the forward.`
        : `The time to expiry is one to four months, so the ${askName} strike should sit a familiar distance ${side} the forward.`;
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
  const why =
    ask.side === "put"
      ? `A desk hedging the downside asks where the ${askName} sits.`
      : `A desk selling upside calls asks where the ${askName} sits.`;
  return `${name}. ${why} ${tenor} ${vol} ${slope} Find the ${askName} as a share of the forward.`;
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
