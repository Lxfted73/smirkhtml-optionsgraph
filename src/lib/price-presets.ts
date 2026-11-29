/**
 * Named example setups for the Price page. These are teaching presets, not
 * numbered quiz cases, and they do not use the case-number scheme.
 *
 * Figures are approximate and illustrative, for teaching only.
 */
import { PRICE_OPEN, GREEKS_TRAVEL } from "./case-ranges.ts";

export const PRICE_PRESET_GROUPS = [
  "Everyday names",
  "Events and high vol",
  "Moneyness",
  "Time and rates",
  "Index and futures",
] as const;

export type PricePresetGroup = (typeof PRICE_PRESET_GROUPS)[number];

export type PricePreset = {
  id: string;
  /** Short label on the picker. */
  name: string;
  group: PricePresetGroup;
  /** One or two sentences: what the setup is, and what the prices show. */
  description: string;
  spot: number;
  days: number;
  ratePct: number;
  divPct: number;
  atmPct: number;
  /** Strike to read, as a percent of the forward. */
  probePct: number;
};

export const PRICE_PRESETS: readonly PricePreset[] = [
  {
    id: "calm-blue-chip",
    name: "Calm blue-chip",
    group: "Everyday names",
    description:
      "A quiet 30-day at-the-money option on a steady name: an illustrative 12% vol, a 4% rate, and a 2% dividend. Time value is modest, and the call and put sit close to each other at the forward.",
    spot: 100,
    days: 30,
    ratePct: 4,
    divPct: 2,
    atmPct: 12,
    probePct: 100,
  },
  {
    id: "low-vol-utility",
    name: "Low-vol utility",
    group: "Everyday names",
    description:
      "A quiet utility: an illustrative 11% vol and a 4.5% dividend against a 4% rate. The forward sits a little below spot, and time value is small.",
    spot: 100,
    days: 30,
    ratePct: 4,
    divPct: 4.5,
    atmPct: 11,
    probePct: 100,
  },
  {
    id: "consumer-staple",
    name: "Consumer staple",
    group: "Everyday names",
    description:
      "A staple name, usually quieter than the market: an illustrative 14% vol, a 2.5% dividend, and 45 days. Time value is modest.",
    spot: 100,
    days: 45,
    ratePct: 4,
    divPct: 2.5,
    atmPct: 14,
    probePct: 100,
  },
  {
    id: "growth-tech",
    name: "Growth tech",
    group: "Everyday names",
    description:
      "A growth-tech name that pays no dividend, at an ordinary 4% rate and an illustrative 28% vol. With q at zero, the forward sits above spot, and sixty days leaves more time value than a short-dated option.",
    spot: 100,
    days: 60,
    ratePct: 4,
    divPct: 0,
    atmPct: 28,
    probePct: 100,
  },
  {
    id: "high-dividend",
    name: "High-dividend stock",
    group: "Everyday names",
    description:
      "A high illustrative yield, around 6%, at a 4% rate. The forward sits below spot, so the at-the-money strike is a little under the stock price, and that lower forward trims the call relative to a low-yield name.",
    spot: 100,
    days: 90,
    ratePct: 4,
    divPct: 6,
    atmPct: 20,
    probePct: 100,
  },
  {
    id: "reit",
    name: "REIT",
    group: "Everyday names",
    description:
      "An illustrative REIT: a 5.5% yield against a 4% rate and an 18% vol, ninety days out. The dividend outruns the rate, so the forward sits below spot.",
    spot: 100,
    days: 90,
    ratePct: 4,
    divPct: 5.5,
    atmPct: 18,
    probePct: 100,
  },
  {
    id: "earnings-week",
    name: "Earnings week",
    group: "Events and high vol",
    description:
      "A short, eventful week: 7 days and an illustrative 50% vol, standing in for an earnings announcement. Even a brief window can be expensive when the market is pricing a large move.",
    spot: 100,
    days: 7,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 50,
    probePct: 100,
  },
  {
    id: "pre-earnings",
    name: "Pre-earnings stock",
    group: "Events and high vol",
    description:
      "A single stock two weeks from earnings, with an illustrative 40% vol and a thin 0.5% yield. The event is still in the window, but there is more time than a one-week expiry.",
    spot: 100,
    days: 14,
    ratePct: 4,
    divPct: 0.5,
    atmPct: 40,
    probePct: 100,
  },
  {
    id: "meme-high-iv",
    name: "Meme, high IV",
    group: "Events and high vol",
    description:
      "An illustrative meme-style name: a $40 stock, ten days, and about 75% vol, no dividend. The gold line is a call a little out of the money. Even a short-dated option is expensive when the market is pricing a large move.",
    spot: 40,
    days: 10,
    ratePct: 4,
    divPct: 0,
    atmPct: 75,
    probePct: 110,
  },
  {
    id: "biotech-catalyst",
    name: "Biotech catalyst",
    group: "Events and high vol",
    description:
      "A biotech-style name ahead of a catalyst: 21 days and an illustrative 65% vol, no dividend. The at-the-money option is rich because a binary event is in the window.",
    spot: 100,
    days: 21,
    ratePct: 4,
    divPct: 0,
    atmPct: 65,
    probePct: 100,
  },
  {
    id: "airline-turbulence",
    name: "Airline, high vol",
    group: "Events and high vol",
    description:
      "An airline-style name in a noisy month: an illustrative 42% vol, a small dividend, and 30 days. High vol lifts both the call and the put.",
    spot: 100,
    days: 30,
    ratePct: 4,
    divPct: 0.8,
    atmPct: 42,
    probePct: 100,
  },
  {
    id: "deep-itm-call",
    name: "Deep ITM call",
    group: "Moneyness",
    description:
      "The gold line is a call struck at 80% of the forward, already well in the money. Most of its value is intrinsic; raising vol adds less than it would at the money. Figures are illustrative.",
    spot: 100,
    days: 30,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 22,
    probePct: 80,
  },
  {
    id: "deep-itm-put",
    name: "Deep ITM put",
    group: "Moneyness",
    description:
      "The white line is a put struck at 125% of the forward, already well in the money. Most of its value is intrinsic; raising vol adds less than it would at the money. Figures are illustrative.",
    spot: 100,
    days: 30,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 22,
    probePct: 125,
  },
  {
    id: "close-otm-put",
    name: "Close OTM put",
    group: "Moneyness",
    description:
      "A put struck at 95% of the forward, a little out of the money, thirty days out. This is the usual shape of a modest downside hedge. Illustrative only.",
    spot: 100,
    days: 30,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 22,
    probePct: 95,
  },
  {
    id: "otm-lottery",
    name: "OTM lottery call",
    group: "Moneyness",
    description:
      "A far out-of-the-money call, struck at 125% of the forward, with only 21 days left. It is cheap because it needs a large move to pay off, which is why it is often compared to a lottery ticket. Illustrative only.",
    spot: 100,
    days: 21,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 35,
    probePct: 125,
  },
  {
    id: "parity-view",
    name: "Put-call parity",
    group: "Moneyness",
    description:
      "The gold line is a strike at 90% of the forward. The call and put differ by the discounted gap between F and K (C − P = e^{−rT}(F − K)), not by vol. Change vol and both prices move, but that gap stays put. Illustrative only.",
    spot: 100,
    days: 30,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 22,
    probePct: 90,
  },
  {
    id: "week-to-expiry",
    name: "Week to expiry",
    group: "Time and rates",
    description:
      "Five days left, at a quiet illustrative 18% vol, no special event. With so little time, σ√T is small and both the call and the put are cheap.",
    spot: 100,
    days: 5,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 18,
    probePct: 100,
  },
  {
    id: "leap-180",
    name: "180-day LEAP",
    group: "Time and rates",
    description:
      "The same ordinary 22% vol and carry, stretched over about 180 days. More time raises both the call and the put, because a move of σ has longer to work through σ√T.",
    spot: 100,
    days: 180,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 22,
    probePct: 100,
  },
  {
    id: "year-leap",
    name: "365-day LEAP",
    group: "Time and rates",
    description:
      "A one-year LEAP at an illustrative 20% vol and ordinary carry. A full year of time value is much larger than the 30-day case, because a move of σ has longer to work through σ√T.",
    spot: 100,
    days: 365,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 20,
    probePct: 100,
  },
  {
    id: "high-rate-2023",
    name: "High-rate 2023",
    group: "Time and rates",
    description:
      "An illustrative 2023-style rate, around 5.25%, with an ordinary 1.5% yield and 22% vol. The forward sits further above spot, and the at-the-money strike moves with it. Rates and vols are approximate, for teaching only.",
    spot: 100,
    days: 90,
    ratePct: 5.25,
    divPct: 1.5,
    atmPct: 22,
    probePct: 100,
  },
  {
    id: "zero-rate-era",
    name: "Zero-rate era",
    group: "Time and rates",
    description:
      "An illustrative 2020–21 setup: the policy rate is near zero (about 0.25%) while the stock still yields something, at an ordinary 22% vol. Carry is negative, so the forward sits below spot.",
    spot: 100,
    days: 90,
    ratePct: 0.25,
    divPct: 1.5,
    atmPct: 22,
    probePct: 100,
  },
  {
    id: "index-atm",
    name: "Equity index",
    group: "Index and futures",
    description:
      "An illustrative equity-index option on a 200 handle: a 16% vol, a 1.6% dividend, and a 4% rate, thirty days out. Index vol is usually quieter than a single stock.",
    spot: 200,
    days: 30,
    ratePct: 4,
    divPct: 1.6,
    atmPct: 16,
    probePct: 100,
  },
  {
    id: "index-leap",
    name: "Index LEAP",
    group: "Index and futures",
    description:
      "The same illustrative index (200 handle, 16% vol, 1.6% yield), stretched to about 180 days. More time raises both the call and the put.",
    spot: 200,
    days: 180,
    ratePct: 4,
    divPct: 1.6,
    atmPct: 16,
    probePct: 100,
  },
  {
    id: "gold-futures",
    name: "Gold futures",
    group: "Index and futures",
    description:
      "An illustrative gold-futures option. The futures is the underlying, so the dividend is set equal to the rate and F sits on that futures price. Vol is a moderate 18%, ninety days out.",
    spot: 100,
    days: 90,
    ratePct: 4,
    divPct: 4,
    atmPct: 18,
    probePct: 100,
  },
  {
    id: "crude-futures",
    name: "Crude futures",
    group: "Index and futures",
    description:
      "An illustrative crude-futures option. Again the futures is the underlying, so q equals r and F sits on the futures price. Vol is higher, around 40%, as a stand-in for an energy contract.",
    spot: 100,
    days: 30,
    ratePct: 4,
    divPct: 4,
    atmPct: 40,
    probePct: 100,
  },
];

/** Original eight Price presets from 313a1a7, still present with the same levers. */
export const ORIGINAL_PRICE_PRESET_IDS = [
  "calm-blue-chip",
  "earnings-week",
  "deep-itm-call",
  "otm-lottery",
  "leap-180",
  "high-rate-2023",
  "high-dividend",
  "parity-view",
] as const;

const OPEN = {
  spot: { value: (p: PricePreset) => p.spot, range: PRICE_OPEN.spot },
  vol: { value: (p: PricePreset) => p.atmPct, range: PRICE_OPEN.vol },
  days: { value: (p: PricePreset) => p.days, range: PRICE_OPEN.days },
  rate: { value: (p: PricePreset) => p.ratePct, range: PRICE_OPEN.rate },
  div: { value: (p: PricePreset) => p.divPct, range: PRICE_OPEN.div },
  greeks: { value: (p: PricePreset) => p.probePct, range: GREEKS_TRAVEL.strike.open },
} as const;

/** True when every lever on the preset sits inside open (Case-off) travel. */
export function pricePresetInOpenRange(preset: PricePreset): boolean {
  return (Object.keys(OPEN) as (keyof typeof OPEN)[]).every((key) => {
    const { value, range } = OPEN[key];
    const v = value(preset);
    return v >= range.min && v <= range.max;
  });
}

/** Presets grouped for the Price-page dropdown, in display order. Each preset appears once. */
export function pricePresetsByGroup(): { group: PricePresetGroup; presets: PricePreset[] }[] {
  return PRICE_PRESET_GROUPS.map((group) => ({
    group,
    presets: PRICE_PRESETS.filter((preset) => preset.group === group),
  })).filter((entry) => entry.presets.length > 0);
}
