/**
 * Named example setups for the Price page. These are teaching presets, not
 * numbered quiz cases, and they do not use the case-number scheme.
 *
 * Figures are approximate and illustrative, for teaching only.
 */
import { PRICE_OPEN, PROBE_TRAVEL } from "./case-ranges.ts";

export type PricePreset = {
  id: string;
  /** Short label on the picker button. */
  name: string;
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
    id: "earnings-week",
    name: "Earnings week",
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
    id: "deep-itm-call",
    name: "Deep ITM call",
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
    id: "otm-lottery",
    name: "OTM lottery call",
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
    id: "leap-180",
    name: "180-day LEAP",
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
    id: "high-rate-2023",
    name: "High-rate 2023",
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
    id: "high-dividend",
    name: "High-dividend stock",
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
    id: "parity-view",
    name: "Put-call parity",
    description:
      "The gold line is a strike at 90% of the forward. The call and put differ by the discounted gap between F and K (C − P = e^{−rT}(F − K)), not by vol. Change vol and both prices move, but that gap stays put. Illustrative only.",
    spot: 100,
    days: 30,
    ratePct: 4,
    divPct: 1.5,
    atmPct: 22,
    probePct: 90,
  },
];

const OPEN = {
  spot: { value: (p: PricePreset) => p.spot, range: PRICE_OPEN.spot },
  vol: { value: (p: PricePreset) => p.atmPct, range: PRICE_OPEN.vol },
  days: { value: (p: PricePreset) => p.days, range: PRICE_OPEN.days },
  rate: { value: (p: PricePreset) => p.ratePct, range: PRICE_OPEN.rate },
  div: { value: (p: PricePreset) => p.divPct, range: PRICE_OPEN.div },
  probe: { value: (p: PricePreset) => p.probePct, range: PROBE_TRAVEL.strike.open },
} as const;

/** True when every lever on the preset sits inside open (Case-off) travel. */
export function pricePresetInOpenRange(preset: PricePreset): boolean {
  return (Object.keys(OPEN) as (keyof typeof OPEN)[]).every((key) => {
    const { value, range } = OPEN[key];
    const v = value(preset);
    return v >= range.min && v <= range.max;
  });
}
