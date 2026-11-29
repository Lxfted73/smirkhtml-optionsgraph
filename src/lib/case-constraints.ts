/**
 * Seeded, realistic constraints on case pages. Offset 302, so targets (page
 * offsets 1–5), starts (101–105), and Price scenario lines (202) stay put.
 *
 * Same case number still picks the same constraint every time. Applying a
 * constraint can change the live inputs, locks, and target versus the raw
 * generator; the raw draws in cases.ts are unchanged.
 *
 * Fixed-delta is not used on Forward or Price (Delta comes later in the nav).
 */
import { levelOfCase, type CaseLevel } from "./case-number.ts";
import { tonesOf, type Tones } from "./price-case-scenarios.ts";

export const CONSTRAINT_OFFSET = 302;

export type ConstraintKind =
  | "atm-call"
  | "fixed-delta"
  | "premium-budget"
  | "earnings"
  | "futures"
  | "rate-shock"
  | "parity"
  | "breakeven"
  /** No story lock: every lever the level frees is the learner's (Forward). */
  | "open";

export type ConstraintPage = "forward" | "price" | "delta" | "iv" | "smile";

export type ConstraintPick = {
  kinds: readonly ConstraintKind[];
  line: string;
};

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LINES: Record<ConstraintKind, string> = {
  "atm-call": "This call is struck at the money: the strike is pinned at the forward (K = F).",
  "fixed-delta": "Land the 25-delta strike, as a share of the forward, for this tape.",
  "premium-budget": "The desk has a premium budget for this option; land the fee inside the band.",
  earnings: "Earnings are in 7 days, so time is locked short and the tape is priced for a jump.",
  futures: "This is a futures option, so the yield matches the rate (q = r) and the forward equals spot.",
  "rate-shock": "A rate shock just reprinted the carry; time and the dividend stay put.",
  parity: "The call and the put share this strike. Parity ties their prices: land the put.",
  breakeven: "Land the fee so the breakeven — strike plus the premium — sits in the band.",
  open: "No story lock this time: every lever this level frees is yours.",
};

/** Page-specific wording where the shared line would be vague. */
const PAGE_LINES: Partial<Record<ConstraintPage, Partial<Record<ConstraintKind, string>>>> = {
  delta: {
    "fixed-delta":
      "Fixed delta: the strike to land is the one with this case’s delta, read as a share of the forward (K/F).",
  },
  iv: {
    "fixed-delta": "Fixed delta: the quoted call is the 25-delta call (call Δ +0.25) for this tape.",
  },
  smile: {
    "atm-call": "The level is read at the money: the strike at the forward (K = F), where ATM vol sits.",
    "fixed-delta":
      "Fixed delta: the wings are read at the 25-delta put (put Δ −0.25) and the 25-delta call (call Δ +0.25), so those strikes move when the curve moves.",
    earnings: "Earnings fall inside this 3-month expiry, so the tape is priced for a jump.",
    futures: "This is a futures option (q = r, so F = S). Smile has no rate or dividend lever, so this only sets the scene.",
  },
};

function lineOf(kinds: readonly ConstraintKind[], page?: ConstraintPage): string {
  return kinds.map((k) => (page ? PAGE_LINES[page]?.[k] : undefined) ?? LINES[k]).join(" ");
}

/** Allowed constraint bundles, by page and level. Combos appear only at L4–L5. */
export const CONSTRAINT_POOL: Record<ConstraintPage, Record<CaseLevel, readonly (readonly ConstraintKind[])[]>> = {
  // Level progression (AGENTS.md “Level progression”): each level frees a lever (or, from L4, finer steps
  // and wider travel) and layers a constraint on levers already free. L1 days; L2 + rate, and a rate
  // shock holds days; L3 + dividend, and futures (q = r) or a rate shock hold the others; L4/L5 keep all
  // three free and layer the multi-lever rule (the start is placed so no single lever can land the band),
  // so the one-lever futures and rate-shock cases stop at L3.
  forward: {
    1: [["open"]],
    2: [["open"], ["rate-shock"]],
    3: [["open"], ["futures"], ["rate-shock"]],
    4: [["open"]],
    5: [["open"]],
  },
  price: {
    1: [["atm-call"], ["futures"], ["earnings"]],
    2: [["atm-call"], ["futures"], ["earnings"]],
    3: [
      ["atm-call"],
      ["futures"],
      ["earnings"],
      ["premium-budget"],
      ["rate-shock"],
      ["breakeven"],
    ],
    4: [
      ["atm-call"],
      ["futures"],
      ["earnings"],
      ["premium-budget"],
      ["rate-shock"],
      ["breakeven"],
      ["parity"],
      ["earnings", "futures"],
      ["futures", "breakeven"],
      ["parity", "futures"],
      ["rate-shock", "futures"],
    ],
    5: [
      ["atm-call"],
      ["futures"],
      ["earnings"],
      ["premium-budget"],
      ["rate-shock"],
      ["breakeven"],
      ["parity"],
      ["earnings", "futures"],
      ["futures", "breakeven"],
      ["parity", "futures"],
      ["rate-shock", "futures"],
      ["earnings", "premium-budget"],
    ],
  },
  delta: {
    1: [["fixed-delta"], ["earnings"], ["futures"]],
    2: [["fixed-delta"], ["earnings"], ["futures"]],
    3: [["fixed-delta"], ["earnings"], ["futures"]],
    4: [["fixed-delta"], ["earnings"], ["futures"], ["fixed-delta", "earnings"], ["fixed-delta", "futures"]],
    5: [["fixed-delta"], ["earnings"], ["futures"], ["fixed-delta", "earnings"], ["fixed-delta", "futures"]],
  },
  iv: {
    1: [["atm-call"], ["earnings"], ["futures"]],
    2: [["atm-call"], ["earnings"], ["futures"]],
    3: [["atm-call"], ["earnings"], ["futures"], ["premium-budget"], ["fixed-delta"], ["rate-shock"]],
    4: [
      ["atm-call"],
      ["earnings"],
      ["futures"],
      ["premium-budget"],
      ["fixed-delta"],
      ["rate-shock"],
      ["fixed-delta", "earnings"],
      ["futures", "fixed-delta"],
    ],
    5: [
      ["atm-call"],
      ["earnings"],
      ["futures"],
      ["premium-budget"],
      ["fixed-delta"],
      ["rate-shock"],
      ["fixed-delta", "earnings"],
      ["futures", "fixed-delta"],
    ],
  },
  smile: {
    1: [["atm-call"], ["earnings"], ["futures"]],
    2: [["atm-call"], ["earnings"], ["futures"]],
    3: [["atm-call"], ["earnings"], ["futures"], ["fixed-delta"]],
    4: [["atm-call"], ["earnings"], ["futures"], ["fixed-delta"], ["fixed-delta", "earnings"]],
    5: [["atm-call"], ["earnings"], ["futures"], ["fixed-delta"], ["fixed-delta", "earnings"]],
  },
};

const FALLBACK: Record<ConstraintPage, readonly ConstraintKind[]> = {
  forward: ["open"],
  price: ["atm-call"],
  delta: ["fixed-delta"],
  iv: ["atm-call"],
  smile: ["atm-call"],
};

/** Pages that may use a fixed-delta constraint. Forward and Price must not. */
export const FIXED_DELTA_PAGES: readonly ConstraintPage[] = ["delta", "iv", "smile"];

export function constraintFitsPrice(kinds: readonly ConstraintKind[], tones: Tones): boolean {
  if (kinds.includes("earnings") && tones.days === "leap") return false;
  return true;
}

export function allowedConstraints(
  page: ConstraintPage,
  level: CaseLevel,
  tones?: Tones,
): (readonly ConstraintKind[])[] {
  const pool = CONSTRAINT_POOL[page][level];
  const filtered =
    page === "price" && tones ? pool.filter((kinds) => constraintFitsPrice(kinds, tones)) : [...pool];
  return filtered.length ? filtered : [FALLBACK[page]];
}

export function caseConstraint(
  page: ConstraintPage,
  caseId: number,
  tones?: Tones,
): ConstraintPick {
  const level = levelOfCase(caseId);
  const pool = allowedConstraints(page, level, tones);
  const rand = rng(caseId * 1000 + CONSTRAINT_OFFSET);
  const kinds = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
  return { kinds, line: lineOf(kinds, page) };
}

export function priceCaseConstraint(caseId: number, input: { atmPct: number; days: number; ratePct: number; divPct: number }): ConstraintPick {
  return caseConstraint("price", caseId, tonesOf(input));
}

export function hasKind(pick: ConstraintPick, kind: ConstraintKind): boolean {
  return pick.kinds.includes(kind);
}
