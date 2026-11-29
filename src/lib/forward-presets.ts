/**
 * Named example setups for the Forward page. These are teaching presets, not
 * numbered quiz cases, and they do not use the case-number scheme.
 *
 * Rate and yield figures drawn from real regimes are approximate and illustrative.
 */
import { FORWARD_OPEN, type ForwardLeverKey } from "./case-ranges.ts";

export type ForwardCarryDirection = "above" | "below" | "at";

export type ForwardPreset = {
  id: string;
  /** Short label on the picker button. */
  name: string;
  /** One or two sentences: what the setup is, and where F sits relative to S and why. */
  description: string;
  /** Where F sits relative to S, from the sign of r − q. */
  direction: ForwardCarryDirection;
  spot: number;
  days: number;
  ratePct: number;
  divPct: number;
};

export const FORWARD_PRESETS: readonly ForwardPreset[] = [
  {
    id: "utility-short",
    name: "Utility, short",
    description:
      "A high-yielding utility over a short window, with an illustrative 5% dividend against a 4% rate. The dividend outruns the rate (q > r), so carry is negative and the forward sits below spot, but only a little, because there is little time for it to build.",
    direction: "below",
    spot: 100,
    days: 21,
    ratePct: 4,
    divPct: 5,
  },
  {
    id: "growth-tech",
    name: "Growth tech",
    description:
      "A growth-tech name that pays no dividend, at an ordinary rate around 4%. With q at zero, all the carry is the rate, so the forward sits above spot.",
    direction: "above",
    spot: 100,
    days: 90,
    ratePct: 4,
    divPct: 0,
  },
  {
    id: "zero-rate",
    name: "Zero-rate era",
    description:
      "An illustrative 2020–21 setup: the policy rate is near zero (about 0.25% here) while the stock still yields something. Carry is negative, so the forward sits below spot.",
    direction: "below",
    spot: 100,
    days: 90,
    ratePct: 0.25,
    divPct: 1.5,
  },
  {
    id: "high-rate-2023",
    name: "High-rate 2023",
    description:
      "An illustrative 2023-style rate, around 5.25%, with an ordinary dividend near 1.5%. The rate outruns the yield, so the forward sits clearly above spot.",
    direction: "above",
    spot: 100,
    days: 90,
    ratePct: 5.25,
    divPct: 1.5,
  },
  {
    id: "q-equals-r",
    name: "q equals r",
    description:
      "When the dividend equals the rate, carry is zero. The forward sits on spot at every expiry, and days no longer move it.",
    direction: "at",
    spot: 100,
    days: 180,
    ratePct: 4,
    divPct: 4,
  },
  {
    id: "leap-180",
    name: "180-day LEAP",
    description:
      "The same ordinary carry as a typical stock (about 4% rate, 1.5% yield), stretched over about 180 days. More time lets (r − q) work longer, so the forward sits further above spot than a short expiry would.",
    direction: "above",
    spot: 100,
    days: 180,
    ratePct: 4,
    divPct: 1.5,
  },
  {
    id: "reit",
    name: "REIT",
    description:
      "A REIT-like name with a high illustrative yield, around 6%, at an ordinary 4% rate. The dividend outruns the rate, so the forward sits below spot, and more days would pull it further down.",
    direction: "below",
    spot: 100,
    days: 90,
    ratePct: 4,
    divPct: 6,
  },
  {
    id: "index-like",
    name: "Index-like",
    description:
      "A broad-index-like yield, around 1.3% (illustrative), at an ordinary 4% rate. Carry is positive but modest, so the forward sits a little above spot.",
    direction: "above",
    spot: 100,
    days: 90,
    ratePct: 4,
    divPct: 1.3,
  },
];

const OPEN: Record<
  ForwardLeverKey,
  { value: (p: ForwardPreset) => number; range: { min: number; max: number } }
> = {
  spot: { value: (p) => p.spot, range: FORWARD_OPEN.spot },
  days: { value: (p) => p.days, range: FORWARD_OPEN.days },
  rate: { value: (p) => p.ratePct, range: FORWARD_OPEN.rate },
  div: { value: (p) => p.divPct, range: FORWARD_OPEN.div },
};

/** True when every lever on the preset sits inside open (Case-off) travel. */
export function forwardPresetInOpenRange(preset: ForwardPreset): boolean {
  return (Object.keys(OPEN) as ForwardLeverKey[]).every((key) => {
    const { value, range } = OPEN[key];
    const v = value(preset);
    return v >= range.min && v <= range.max;
  });
}

/** The sign of r − q, as a direction of F relative to S. */
export function forwardCarryDirection(ratePct: number, divPct: number): ForwardCarryDirection {
  const carry = ratePct - divPct;
  if (carry > 0) return "above";
  if (carry < 0) return "below";
  return "at";
}
