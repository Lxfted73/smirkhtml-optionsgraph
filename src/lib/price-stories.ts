import { PRICE_CASE, PRICE_OPEN, type PriceLevelId } from "./case-ranges.ts";

export type Tale = "mill" | "stock" | "airline" | "roaster" | "farmer" | "importer" | "power" | "metals";
export type LeverName = "spot" | "vol" | "days" | "rate" | "div";

/**
 * One business that would buy an at-the-money call, told in plain words. Mill and Stock are
 * the original two (hand-written below); the rest share one template so every lever sentence
 * stays true to the same Black-76 numbers. All illustrative: the businesses are made up.
 */
type TaleDef = {
  /** Picker label. */
  label: string;
  /** Lower-case holder, e.g. "the airline". */
  who: string;
  /** What the call is on, lower case, e.g. "jet fuel". */
  asset: string;
  /** Capitalised asset for the start of a sentence. */
  Asset: string;
  /** Why they want the right to buy later (one sentence, no period at the end). */
  need: string;
  /** What happens if the asset rises with no call (one sentence, no period). */
  pain: string;
  /** A very calm market and a wild one, for the vol range sentence. */
  wild: string;
  /** What the dividend-yield lever means for this asset (one or two sentences). */
  yieldLine: (value: string) => string;
  /** The open-travel refusal sentence for the yield lever (no numbers; they are added). */
  yieldName: string;
  /** Who is uncovered over the days range. */
  window: string;
};

const COMMODITY_YIELD = (asset: string) => (value: string) =>
  `The yield is ${value}. In this model it stands for what holding ${asset} earns or saves, net of storage, so the forward is lower. A higher yield makes this at-the-money call cheaper. A lower yield makes it more expensive.`;

/**
 * Time words in a tale's need follow the case's time to expiry, so a 7-day case never says
 * “in a few months”. Without days (no case) the wording stays in months, as before.
 */
export function timeWords(days?: number): { coming: string; next: string; due: string } {
  if (days == null) return { coming: "the coming months", next: "the next few months", due: "in a few months" };
  if (days <= 10) return { coming: "the coming week", next: "the next week or so", due: "in about a week" };
  if (days <= 45) return { coming: "the coming weeks", next: "the next few weeks", due: "in a few weeks" };
  if (days <= 120) return { coming: "the coming months", next: "the next few months", due: "in a few months" };
  return { coming: "the coming months", next: "the next several months", due: "in several months" };
}

/** Fill a need's {coming} / {next} / {due} slots from the case's days. */
export function fillTime(text: string, days?: number): string {
  const w = timeWords(days);
  return text.replace("{coming}", w.coming).replace("{next}", w.next).replace("{due}", w.due);
}

export const TALES: Record<Exclude<Tale, "mill" | "stock">, TaleDef> = {
  airline: {
    label: "Airline fuel",
    who: "the airline",
    asset: "jet fuel",
    Asset: "Jet fuel",
    need: "An airline has sold tickets for {coming} at fixed fares and has not bought all the jet fuel to fly them",
    pain: "If fuel rises first, the fares are stuck and the airline eats the difference",
    wild: "a refinery outage or a war",
    yieldLine: COMMODITY_YIELD("fuel"),
    yieldName: "stored fuel",
    window: "the airline is actually uncovered",
  },
  roaster: {
    label: "Coffee roaster",
    who: "the roaster",
    asset: "coffee beans",
    Asset: "Coffee beans",
    need: "A coffee roaster has promised cafés a price for {next} and still has to buy the green beans",
    pain: "If beans rise first, the café price is stuck and the roaster pays the difference",
    wild: "a frost in a big growing region",
    yieldLine: COMMODITY_YIELD("beans"),
    yieldName: "stored beans",
    window: "the roaster is actually uncovered",
  },
  farmer: {
    label: "Grain farmer",
    who: "the farmer",
    asset: "wheat",
    Asset: "Wheat",
    need: "A farmer has already sold this season's wheat on a fixed-price contract to lock in cash, and wants to keep some upside if wheat rallies",
    pain: "If wheat rises after the sale, the contract price is stuck and the farmer misses the rally",
    wild: "a drought",
    yieldLine: COMMODITY_YIELD("grain"),
    yieldName: "stored grain",
    window: "before harvest-time prices settle",
  },
  importer: {
    label: "Importer (FX)",
    who: "the importer",
    asset: "euros",
    Asset: "Euros",
    need: "An importer owes a European supplier in euros {due} and sells the goods at home in dollars",
    pain: "If the euro rises first, the bill in dollars grows and the margin shrinks",
    wild: "a currency crisis",
    yieldLine: (value) =>
      `The yield is ${value}. For a currency it is the euro interest rate: holding euros earns it, so the forward is lower. A higher euro rate makes this at-the-money call cheaper. A lower one makes it more expensive.`,
    yieldName: "euro interest rate",
    window: "until the invoice is due",
  },
  power: {
    label: "Power plant gas",
    who: "the power plant",
    asset: "natural gas",
    Asset: "Natural gas",
    need: "A gas-fired power plant has sold electricity ahead at a fixed price and still has to buy the gas to burn",
    pain: "If gas rises first, the power price is stuck and the plant pays the difference",
    wild: "a cold snap or a pipeline outage",
    yieldLine: COMMODITY_YIELD("gas"),
    yieldName: "stored gas",
    window: "the plant is actually uncovered",
  },
  metals: {
    label: "Copper buyer",
    who: "the wire maker",
    asset: "copper",
    Asset: "Copper",
    need: "A wire maker has quoted builders a fixed price for cable and still has to buy the copper",
    pain: "If copper rises first, the quote is stuck and the wire maker pays the difference",
    wild: "a mine strike",
    yieldLine: COMMODITY_YIELD("metal"),
    yieldName: "stored metal",
    window: "the wire maker is actually uncovered",
  },
};

/** Picker order: the original two first, then the newer businesses. */
export const TALE_ORDER: readonly Tale[] = ["stock", "mill", "airline", "roaster", "farmer", "importer", "power", "metals"];

export function taleLabel(tale: Tale): string {
  if (tale === "mill") return "Feed mill";
  if (tale === "stock") return "Stock";
  return TALES[tale].label;
}

export function taleText(
  tale: Tale,
  full: boolean,
  band: { low: string; high: string } | null,
  days?: number,
): string {
  const fee = band
    ? `A manager said that fee should land between ${band.low} and ${band.high}. Move the levers that are not held until it does. The manager is made up.`
    : "The case is off, so nothing is pulling the levers back. The ATM call is the fee at the numbers where you set them.";
  if (tale === "mill") return full ? millFull(fee) : millShort(fee);
  if (tale === "stock") return full ? stockFull(fee) : stockShort(fee);
  const t = { ...TALES[tale], need: fillTime(TALES[tale].need, days) };
  if (!full) {
    return `${t.need}. A call is the fee for the right to buy ${t.asset} later. ${fee} Dragging the ${t.asset} price here does not mean ${t.asset} rallied after the call was bought. The strike is redrawn at the money, so you are pricing a new call.`;
  }
  return `${t.need}. ${t.pain}.

${capital(t.who)} can buy a call. The call is not the ${t.asset}. It is the right to buy ${t.asset} later at a strike written into the contract, for a fee paid now, called the premium. If ${t.asset} stays flat or falls, ${t.who} lets the call expire and the fee is gone, like an insurance premium when nothing burned. If ${t.asset} rises through the strike, ${t.who} uses the call and the cost stops rising there.

That is what happens after the call is bought, when the strike is already fixed. This screen is the moment before, when ${t.who} is asking what the fee should be. The call on the screen is struck at the forward, so the strike moves whenever the forward moves. ${fee}`;
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function millShort(fee: string): string {
  return `A feed mill already sold the feed at a fixed price and still has to buy the corn. A call is the fee for the right to buy corn later. ${fee} Dragging spot here does not mean corn rallied after the call was bought. The strike is redrawn at the money, so you are pricing a new call.`;
}

function stockShort(fee: string): string {
  return `A buyer wants the right to purchase a stock later, near the price the market already expects. The call is the fee for that right, paid now whether or not they use it. ${fee} Dragging the stock price here does not show an old call going in the money. The strike is redrawn at the money.`;
}

function millFull(fee: string): string {
  return `A feed mill turns corn into animal feed and has already promised farms a price. It has not bought all the corn yet. If corn rises before the mill buys it, the feed price is stuck and the mill pays the difference.

The mill can buy a call. The call is not the corn. It is the right to buy corn later at a strike written into the contract. The mill pays a fee now, called the premium. If corn stays flat or falls, the mill buys corn in the market and lets the call expire. The fee is gone, like an insurance premium when nothing burned. If corn rises through that strike, the mill uses the call and the corn cost stops rising.

That story is what happens after the call is bought, when the strike is already fixed. This screen is the moment before, when the mill is asking what the fee should be. The call on the screen is struck at the forward, so the strike moves whenever the forward moves. ${fee}`;
}

function stockFull(fee: string): string {
  return `Someone wants shares later and does not want to pay up if the stock runs. They buy a call. A call is the right to buy the stock at a strike written today. They pay a fee now. If the stock never rises through that strike, they buy in the market and the fee is spent. If it does rise, they use the call and their purchase price stops at the strike.

That is the life of a call after the strike is fixed. This screen is the quote, before anyone has bought it. The strike is redrawn at the forward whenever you move a lever that moves the forward. You are not watching an old call go in the money. You are asking what a new at-the-money call costs. ${fee}`;
}

export function leverWhy(tale: Tale, lever: LeverName, value: string, held: boolean, heldByCase: boolean): string {
  const lock = !held
    ? ""
    : heldByCase
      ? " This case is holding the lever, so it will not move."
      : " You are holding it, so it stays here while you move the others.";
  const base =
    tale === "mill" ? millLever(lever, value) : tale === "stock" ? stockLever(lever, value) : taleLever(TALES[tale], lever, value);
  return base + lock;
}

function taleLever(t: TaleDef, lever: LeverName, value: string): string {
  if (lever === "spot") {
    return `${t.Asset} is quoted at ${value}. The strike moves with it, because this call is kept at the money. A higher quote means a bigger pile of dollars is being covered, so the fee is larger.`;
  }
  if (lever === "vol") {
    return `Expected movement is ${value}. ${capital(t.who)} only uses the call if ${t.asset} rises. A wilder market makes that rise more plausible, so the fee goes up. A calmer market makes it less plausible, so the fee goes down.`;
  }
  if (lever === "days") {
    return `The call lasts ${value}. More days means more time for ${t.asset} to make a large move, so the fee rises. Fewer days means a shorter wait, so the fee falls.`;
  }
  if (lever === "rate") {
    return `Borrowing is ${value}. A higher rate lifts the forward, and the discount pulls the fee back down by about the same amount. On a call struck at the forward those two cancel, so this lever barely moves the number.`;
  }
  return t.yieldLine(value);
}

function millLever(lever: LeverName, value: string): string {
  if (lever === "spot") {
    return `Corn is quoted at ${value}. The strike moves with it, because this call is kept at the money. A higher quote does not mean the mill's old call got lucky. It means the corn being insured is a bigger pile of dollars, so the fee is larger.`;
  }
  if (lever === "vol") {
    return `Expected movement is ${value}. The mill only uses the call if corn rises. A wilder market makes that rise more plausible, so the fee goes up. A calmer market makes it less plausible, so the fee goes down. The fall in corn does not hurt the same way, because the mill can let the call expire.`;
  }
  if (lever === "days") {
    return `The call lasts ${value}. More days means more time for corn to make a large move, so the fee rises. Fewer days means the protection covers a shorter wait, so the fee falls.`;
  }
  if (lever === "rate") {
    return `Borrowing is ${value}. A higher rate lifts the forward, and the discount pulls the fee back down by about the same amount. On a call struck at the forward those two cancel, so this lever barely moves the number.`;
  }
  return `The yield is ${value}. Whoever holds the corn collects that yield, so the forward is lower. A higher yield makes this at-the-money call cheaper. A lower yield makes it more expensive.`;
}

function stockLever(lever: LeverName, value: string): string {
  if (lever === "spot") {
    return `The stock is ${value}. The strike is redrawn at the forward, so you are not sliding an old call into the money. You are pricing a new at-the-money call on a more or less expensive stock. More dollars of stock means a larger fee.`;
  }
  if (lever === "vol") {
    return `Expected movement is ${value}. The call owner only uses the right if the stock rises. More expected movement makes that rise more plausible, so the fee rises. Less movement makes it cheaper. A drop does not hurt the owner the same way, because they can walk away.`;
  }
  if (lever === "days") {
    return `The call lasts ${value}. More time means more chance of a large move before expiry, so the fee rises. Less time means the insurance covers a shorter window, so the fee falls.`;
  }
  if (lever === "rate") {
    return `The interest rate is ${value}. It lifts the forward, and discounting pulls the fee back down. For a call struck at the forward those cancel, so the fee barely changes. If the strike were fixed and the stock then rallied, the rate would matter more. That is not this lever.`;
  }
  return `The dividend yield is ${value}. Dividends leave the stock, so the forward is lower. A higher yield makes the at-the-money call cheaper. A lower yield makes it more expensive.`;
}

/** "A" or "An" before a spoken number such as 8% or 11%. */
function article(text: string): string {
  return /^(8|11|18|80)/.test(text) ? "An" : "A";
}

const unit: Record<LeverName, string> = { spot: "", vol: "%", days: "", rate: "%", div: "%" };

function openNumber(lever: LeverName, edge: "min" | "max"): string {
  return `${PRICE_OPEN[lever][edge]}${unit[lever]}`;
}

/**
 * The refusal sentence under a free lever while the case is on. The numbers come from
 * PRICE_CASE, the same table priceCase samples, so the words cannot disagree with the slider.
 * The spot sentence never says an old call moves into the money, and the rate sentence never says a
 * higher rate makes this fee larger.
 */
export function rangeWhy(tale: Tale, level: PriceLevelId, lever: LeverName): string {
  const range = PRICE_CASE[level][lever];
  if (!range) return "";
  const { min, max } = range;
  if (tale !== "mill" && tale !== "stock") return taleRange(TALES[tale], lever, min, max);
  const mill = tale === "mill";
  if (lever === "vol") {
    const wild = mill ? "a drought or a war" : "a crash month";
    const quiet = mill ? "corn" : "the stock";
    return `${min}% pretends ${quiet} barely moves. ${max}% is ${wild}. This case is a normal month, so the fee is priced between those.`;
  }
  if (lever === "spot") {
    const thing = mill
      ? `The mill can see the cash market. Corn is not ${openNumber("spot", "min")} and it is not ${openNumber("spot", "max")}.`
      : `The stock is not ${openNumber("spot", "min")} and it is not ${openNumber("spot", "max")}. The desk can see where it trades.`;
    return `${thing} The quote stays between ${min} and ${max}.`;
  }
  if (lever === "days") {
    const window = max <= 120 ? "weeks" : "weeks and months";
    return mill
      ? `The feed was not promised for tomorrow and not for a year. The call covers the ${window} the mill is actually uncovered, ${min} to ${max} days.`
      : `Nobody quotes a call that expires tomorrow, and nobody asks for a year here. The call covers the ${window} the buyer actually cares about, ${min} to ${max} days.`;
  }
  if (lever === "rate") {
    return mill
      ? `Borrowing is a normal rate, not ${openNumber("rate", "max")}. This quote stays between ${min} and ${max}.`
      : `The interest rate is a normal one, not ${openNumber("rate", "max")}. This quote stays between ${min} and ${max}.`;
  }
  return mill
    ? `Stored corn does not pay a ${openNumber("div", "max")} yield in a normal market. This quote keeps the yield between ${min} and ${max}.`
    : `${article(openNumber("div", "max"))} ${openNumber("div", "max")} dividend yield is not a normal stock. This quote keeps the yield between ${min} and ${max}.`;
}

function taleRange(t: TaleDef, lever: LeverName, min: number, max: number): string {
  if (lever === "vol") {
    return `${min}% pretends ${t.asset} barely moves. ${max}% is ${t.wild}. This case is a normal month, so the fee is priced between those.`;
  }
  if (lever === "spot") {
    return `${capital(t.who)} can see where ${t.asset} trades, in this page's units. It is not ${openNumber("spot", "min")} and it is not ${openNumber("spot", "max")}. The quote stays between ${min} and ${max}.`;
  }
  if (lever === "days") {
    const window = max <= 120 ? "weeks" : "weeks and months";
    return `Nobody needs this cover for tomorrow or for a year. The call covers the ${window} ${t.window}, ${min} to ${max} days.`;
  }
  if (lever === "rate") {
    return `Borrowing is a normal rate, not ${openNumber("rate", "max")}. This quote stays between ${min} and ${max}.`;
  }
  const top = openNumber("div", "max");
  if (t.asset === "euros") {
    return `${article(top)} ${top} euro interest rate is not a normal setting. This quote keeps the yield between ${min} and ${max}.`;
  }
  return `${article(top)} ${top} yield on ${t.yieldName} is not a normal setting. This quote keeps the yield between ${min} and ${max}.`;
}
