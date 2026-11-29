/**
 * Named example setups for the Delta page. Teaching presets, not numbered quiz cases.
 * The concrete dollar sentence is computed from the same Black-76 helpers the app uses.
 * Figures are approximate and illustrative.
 */
import { deltaStrikes, forwardPrice, quoteAt, smileVol } from "./black76.ts";
import { DELTA_OPEN, GREEKS_TRAVEL, SMILE_HELD } from "./case-ranges.ts";

export const DELTA_PRESET_HELD = {
  spot: 100,
  ratePct: 4,
  divPct: 1.5,
  convexity: SMILE_HELD.convexity,
} as const;

export type DeltaPresetRead = "atm-call" | "probe-call" | "put-25d";

export type DeltaPreset = {
  id: string;
  name: string;
  /** Qualitative setup. The dollar line is computed separately so it cannot drift from the math. */
  description: string;
  days: number;
  atmPct: number;
  slope: number;
  probePct: number;
  read: DeltaPresetRead;
};

export const DELTA_PRESETS: readonly DeltaPreset[] = [
  {
    id: "calm-blue-chip",
    name: "Calm blue-chip",
    description:
      "A quiet 30-day at-the-money call on a steady name, with an illustrative 12% vol and ordinary equity skew. Delta sits near one half, so the option moves about half as much as the stock.",
    days: 30,
    atmPct: 12,
    slope: -0.45,
    probePct: 100,
    read: "atm-call",
  },
  {
    id: "earnings-week",
    name: "Earnings week",
    description:
      "A short, eventful week: 7 days and an illustrative 50% vol. High vol keeps delta from dropping off as quickly away from the forward, so the 25-delta strikes sit farther out.",
    days: 7,
    atmPct: 50,
    slope: -0.45,
    probePct: 100,
    read: "atm-call",
  },
  {
    id: "deep-itm-call",
    name: "Deep ITM call",
    description:
      "A call struck at 80% of the forward, already well in the money. Delta is high, so the option behaves more like the stock, and a 100-contract long needs a large short share hedge. Illustrative only.",
    days: 30,
    atmPct: 22,
    slope: -0.45,
    probePct: 80,
    read: "probe-call",
  },
  {
    id: "otm-lottery",
    name: "OTM lottery call",
    description:
      "A far out-of-the-money call, struck at 125% of the forward, with 21 days left. Delta is small, so a $1 stock move barely changes the option, and the hedge is only a handful of shares. Illustrative only.",
    days: 21,
    atmPct: 35,
    slope: -0.45,
    probePct: 125,
    read: "probe-call",
  },
  {
    id: "leap-180",
    name: "180-day LEAP",
    description:
      "An at-the-money call stretched over about 180 days, with ordinary 22% vol. More time keeps delta closer to one half even a little off the money, and the 25-delta strikes sit farther from the forward.",
    days: 180,
    atmPct: 22,
    slope: -0.45,
    probePct: 100,
    read: "atm-call",
  },
  {
    id: "high-rate-2023",
    name: "High-rate 2023",
    description:
      "An illustrative 2023-style rate in the carry (set on the Price or Forward page at about 5.25%) would lift the forward and move the at-the-money strike with it. Here the delta levers stay ordinary: 90 days, 22% vol, typical equity slope. Rates are approximate, for teaching only.",
    days: 90,
    atmPct: 22,
    slope: -0.45,
    probePct: 100,
    read: "atm-call",
  },
  {
    id: "put-25d",
    name: "25-delta put",
    description:
      "The put whose forward delta is −0.25, the same 25-delta put the Smile page names. Desks quote this strike by delta rather than by the dollar strike, so it stays a moderate downside put whatever the stock price is. Illustrative only.",
    days: 30,
    atmPct: 22,
    slope: -0.45,
    probePct: 90,
    read: "put-25d",
  },
];

export type DeltaPresetLine = {
  kind: "call" | "put";
  spotDelta: number;
  hedgeShares: number;
  hedgeSide: "short" | "long";
  /** One or two sentences, including the dollar move, the hedge, and a rough ITM-probability note. */
  line: string;
};

export function deltaPresetQuote(preset: DeltaPreset) {
  const spot = DELTA_PRESET_HELD.spot;
  const rate = DELTA_PRESET_HELD.ratePct / 100;
  const dividend = DELTA_PRESET_HELD.divPct / 100;
  const time = preset.days / 365;
  const atm = preset.atmPct / 100;
  const forward = forwardPrice(spot, rate, dividend, time);
  if (preset.read === "put-25d") {
    const marks = deltaStrikes(forward, time, atm, preset.slope, DELTA_PRESET_HELD.convexity, 0.25);
    const k = Math.log(marks.putStrike / forward);
    const vol = smileVol(k, atm, preset.slope, DELTA_PRESET_HELD.convexity);
    return { forward, strike: marks.putStrike, quote: quoteAt(forward, marks.putStrike, time, rate, dividend, vol) };
  }
  const strike = preset.read === "atm-call" ? forward : forward * (preset.probePct / 100);
  const k = Math.log(strike / forward);
  const vol = smileVol(k, atm, preset.slope, DELTA_PRESET_HELD.convexity);
  return { forward, strike, quote: quoteAt(forward, strike, time, rate, dividend, vol) };
}

export function deltaPresetLine(preset: DeltaPreset): DeltaPresetLine {
  const { quote } = deltaPresetQuote(preset);
  const kind: "call" | "put" = preset.read === "put-25d" ? "put" : "call";
  const spotDelta = kind === "call" ? quote.spotCallDelta : quote.spotPutDelta;
  const abs = Math.abs(spotDelta);
  const hedgeShares = Math.round(abs * 100 * 100);
  const hedgeSide: "short" | "long" = spotDelta >= 0 ? "short" : "long";
  const move = abs.toFixed(2);
  const gains = spotDelta >= 0 ? "gains" : "loses";
  const itmPct = Math.round(abs * 100);
  const line =
    `This ${kind}’s delta is ${spotDelta.toFixed(2)}: if the stock rises $1, the option ${gains} about $${move}. ` +
    `Hedge 100 contracts with ~${hedgeShares.toLocaleString("en-US")} shares ${hedgeSide}. ` +
    `That is also a rough sense that the ${kind} has about a ${itmPct}% chance of finishing in the money.` +
    (preset.read === "put-25d"
      ? " The Smile page uses this same 25-delta put as a named point on the curve."
      : "");
  return { kind, spotDelta, hedgeShares, hedgeSide, line };
}

export function deltaPresetInOpenRange(preset: DeltaPreset): boolean {
  return (
    preset.days >= DELTA_OPEN.days.min &&
    preset.days <= DELTA_OPEN.days.max &&
    preset.atmPct >= DELTA_OPEN.vol.min &&
    preset.atmPct <= DELTA_OPEN.vol.max &&
    preset.slope >= DELTA_OPEN.slope.min &&
    preset.slope <= DELTA_OPEN.slope.max &&
    preset.probePct >= GREEKS_TRAVEL.strike.open.min &&
    preset.probePct <= GREEKS_TRAVEL.strike.open.max
  );
}
