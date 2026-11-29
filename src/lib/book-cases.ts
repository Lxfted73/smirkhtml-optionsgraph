/**
 * Book: the last page. Desk tasks that use the Greeks as tools. Every answer is computed from the
 * Black-76 code in black76.ts (quoteAt and greeksAt), with one flat vol per case (no smile here).
 * Educational framing only: the client, the book and every number are illustrative.
 *
 * Seeds: caseNumber × 1000 + 7 (case) and + 107 (start), after Greeks 6/106.
 *
 * Kinds:
 *   hedge       shares to trade so the desk's option position is delta-flat
 *   event-vega  dollar change of the position if implied vol drops N points (vega estimate)
 *   pnl-explain predicted change from delta, gamma and theta after a spot move and days passing
 *   rebalance   shares to trade after a spot jump to get flat again (the hedge moved because of gamma)
 *   vega-limit  pick strike and tenor so the trade's vega uses the limit without going over
 */
import { forwardPrice, greeksAt, quoteAt } from "./black76.ts";
import { levelOfCase, rollCaseNumber, type CaseLevel } from "./case-number.ts";
import { snapToGrid, type Range } from "./case-ranges.ts";
import { rng } from "./cases.ts";

export const BOOK_CASE_OFFSET = 7;
export const BOOK_START_OFFSET = 107;
/** Shares per listed equity option contract. */
export const CONTRACT_MULTIPLIER = 100;

export type BookKind = "hedge" | "event-vega" | "pnl-explain" | "rebalance" | "vega-limit";
export type Side = "call" | "put";

export const BOOK_KINDS: Record<CaseLevel, BookKind[]> = {
  1: ["hedge"],
  2: ["hedge", "event-vega"],
  3: ["hedge", "event-vega", "pnl-explain"],
  4: ["pnl-explain", "rebalance", "vega-limit"],
  5: ["rebalance", "vega-limit", "pnl-explain"],
};

export const BOOK_KIND_NAMES: Record<BookKind, string> = {
  hedge: "Hedge sizing",
  "event-vega": "Event vega",
  "pnl-explain": "P&L explain",
  rebalance: "Rebalance",
  "vega-limit": "Vega limit",
};

/** Band half-width: a share of the answer with a floor (shares or dollars). Tighter each level. */
export const BOOK_TOLERANCE: Record<CaseLevel, { share: number; floor: number }> = {
  1: { share: 0.05, floor: 3 },
  2: { share: 0.045, floor: 3 },
  3: { share: 0.04, floor: 2 },
  4: { share: 0.035, floor: 2 },
  5: { share: 0.03, floor: 1.5 },
};
/** Vega limit: the band is [cap × (1 − share), cap]. */
export const VEGA_LIMIT_SHARE: Record<CaseLevel, number> = {
  1: 0.1,
  2: 0.1,
  3: 0.08,
  4: 0.06,
  5: 0.05,
};

export const VEGA_LIMIT_TRAVEL = {
  strikePct: { range: { min: 80, max: 120 }, step: 1 },
  days: { range: { min: 7, max: 365 }, step: 1 },
} as const;

export type Market = {
  spot: number;
  ratePct: number;
  divPct: number;
  days: number;
  volPct: number;
};

export type AnswerSpec = {
  label: string;
  unit: "shares" | "$";
  /** The computed answer. Never shown before the learner is inside. */
  value: number;
  low: number;
  high: number;
  step: number;
  range: Range;
};

export type LimitSpec = {
  cap: number;
  capLow: number;
  /** L5: the desk's delta (shares) must also stay in this band. */
  delta?: { low: number; high: number };
  witness: { strikePct: number; days: number };
};

export type BookCase = {
  caseId: number;
  level: CaseLevel;
  kind: BookKind;
  client: string;
  side: Side;
  /** The desk's position: long or short the options. */
  position: "long" | "short";
  contracts: number;
  market: Market;
  /** Strike in dollars (answer tasks). Vega-limit picks its own. */
  strike: number;
  spotMove?: number;
  daysPassed?: number;
  volDrop?: number;
  /** Rebalance: shares already held as the hedge, set flat at the old spot (rounded). */
  hedgeShares?: number;
  answer?: AnswerSpec;
  limit?: LimitSpec;
  /** What a full Black-76 reprice gives, shown for comparison after the learner is inside. */
  reprice?: number;
  /** Rebalance: the gamma first guess, −sign·n·100·Γ·ΔS, shown for comparison. */
  gammaGuess?: number;
};

const CLIENTS = [
  "a pension fund",
  "an airline treasury team",
  "a family office",
  "a coffee roaster",
  "a grain co-op",
  "an insurance company",
  "a university endowment",
  "a hedge fund",
] as const;

export function rollBookCase(level: CaseLevel): number {
  return rollCaseNumber(level);
}

function pick<T>(rand: () => number, list: readonly T[]): T {
  return list[Math.floor(rand() * list.length)];
}
function grid(rand: () => number, min: number, max: number, step: number): number {
  const steps = Math.round((max - min) / step);
  return Number((min + Math.floor(rand() * (steps + 1)) * step).toFixed(8));
}

/** Option value per share and Greeks per share, flat vol, Black-76 in spot terms. */
export function optionAt(side: Side, m: Market, strike: number) {
  const rate = m.ratePct / 100;
  const dividend = m.divPct / 100;
  const time = Math.max(m.days, 1) / 365;
  const vol = m.volPct / 100;
  const forward = forwardPrice(m.spot, rate, dividend, time);
  const q = quoteAt(forward, strike, time, rate, dividend, vol);
  const g = greeksAt(m.spot, strike, time, rate, dividend, vol);
  return {
    value: side === "call" ? q.call : q.put,
    delta: side === "call" ? g.callDelta : g.putDelta,
    gamma: g.gamma,
    vega: g.vega,
    theta: side === "call" ? g.callTheta : g.putTheta,
  };
}

export function sign(c: Pick<BookCase, "position">): 1 | -1 {
  return c.position === "long" ? 1 : -1;
}

/** Desk's position value in dollars (all contracts). */
export function positionValue(c: BookCase, m: Market, strike = c.strike): number {
  return sign(c) * c.contracts * CONTRACT_MULTIPLIER * optionAt(c.side, m, strike).value;
}

/** Desk's position delta in shares. */
export function positionDelta(c: BookCase, m: Market, strike = c.strike): number {
  return sign(c) * c.contracts * CONTRACT_MULTIPLIER * optionAt(c.side, m, strike).delta;
}

/** Vega of the trade in dollars per vol point (magnitude: the limit is on size, either way). */
export function tradeVega(c: BookCase, strikePct: number, days: number): number {
  const m = { ...c.market, days };
  return c.contracts * CONTRACT_MULTIPLIER * optionAt(c.side, m, (strikePct / 100) * m.spot).vega;
}

export function limitDelta(c: BookCase, strikePct: number, days: number): number {
  const m = { ...c.market, days };
  return positionDelta(c, m, (strikePct / 100) * m.spot);
}

function bandAround(value: number, level: CaseLevel, unit: "shares" | "$") {
  const t = BOOK_TOLERANCE[level];
  const floor = unit === "$" ? t.floor : Math.max(1, Math.round(t.floor));
  const half = Math.max(t.share * Math.abs(value), floor);
  return { low: value - half, high: value + half };
}

function dollarRange(...values: number[]): Range {
  const big = Math.max(...values.map((v) => Math.abs(v)));
  const reach = Math.max(50, Math.ceil((big * 2 + 20) / 50) * 50);
  return { min: -reach, max: reach };
}

function marketFor(rand: () => number, level: CaseLevel, kind: BookKind): Market {
  // Draw everything every time so the stream is stable; levels decide what is used.
  const spot = grid(rand, 40, 160, 5);
  const ratePct = grid(rand, 1, 6, 0.25);
  const divPct = grid(rand, 0, 3, 0.25);
  const days = grid(rand, 14, 120, 1);
  const volPct = grid(rand, 15, 45, 1);
  const eventVol = grid(rand, 40, 80, 1);
  if (level === 1) return { spot: 100, ratePct: 4, divPct: 1.5, days: 30, volPct };
  return {
    spot,
    ratePct,
    divPct,
    days,
    volPct: kind === "event-vega" ? eventVol : volPct,
  };
}

export function bookCase(caseId: number): BookCase {
  const level = levelOfCase(caseId);
  const rand = rng(caseId * 1000 + BOOK_CASE_OFFSET);
  const kind = pick(rand, BOOK_KINDS[level]);
  const client = pick(rand, CLIENTS);
  const market = marketFor(rand, level, kind);
  const sideDraw = rand();
  const posDraw = rand();
  const nDraw = rand();
  const pctDraw = grid(rand, 88, 112, 1);
  const moveDraw = rand();
  const moveDir = rand() < 0.5 ? -1 : 1;
  const dtDraw = grid(rand, 1, 5, 1);
  const dropDraw = grid(rand, 5, 20, 1);
  const witnessPct = grid(rand, 85, 115, 1);
  const witnessDays = grid(rand, 20, 300, 1);

  const side: Side = level === 1 ? "call" : sideDraw < 0.5 ? "call" : "put";
  // Hedge and rebalance: the desk sold options to the client. Event vega: the desk bought ahead of
  // the event. P&L explain: either. Vega limit: the client buys, so the desk is short.
  const position: "long" | "short" =
    kind === "event-vega"
      ? "long"
      : kind === "pnl-explain" || (kind === "hedge" && level >= 3)
        ? posDraw < 0.5
          ? "long"
          : "short"
        : "short";
  const contracts =
    level === 1 ? 1 + Math.floor(nDraw * 5) : 2 + Math.floor(nDraw * (level >= 4 ? 29 : 14));
  const firstStrike = Math.round((pctDraw / 100) * market.spot);
  if (kind === "vega-limit") {
    return vegaLimitCase(
      { caseId, level, kind, client, side, position, contracts, market, strike: firstStrike },
      rand,
      witnessPct,
      witnessDays,
    );
  }
  // An answer that rounds to nothing teaches nothing: re-draw the strike nearer the money (last in
  // the stream, so nothing else shifts) until the answer is clearly away from zero.
  const meaningful = (c: BookCase) =>
    Math.abs(c.answer!.value) >= (c.answer!.unit === "$" ? 25 : 10) &&
    !(c.answer!.low <= 0 && c.answer!.high >= 0);
  let made = answerCase(
    { caseId, level, kind, client, side, position, contracts, market, strike: firstStrike },
    { moveDraw, moveDir, dtDraw, dropDraw },
  );
  for (let i = 0; i < 16 && !meaningful(made); i++) {
    const strike = Math.round((grid(rand, 96, 104, 1) / 100) * market.spot);
    made = answerCase(
      { ...made, strike, answer: undefined },
      { moveDraw, moveDir, dtDraw, dropDraw },
    );
  }
  return made;
}

function answerCase(
  base: BookCase,
  d: { moveDraw: number; moveDir: number; dtDraw: number; dropDraw: number },
): BookCase {
  const { level, kind, side, contracts, market, strike } = base;
  const { moveDraw, moveDir, dtDraw, dropDraw } = d;
  const s = sign(base);
  const n = contracts * CONTRACT_MULTIPLIER;
  const now = optionAt(side, market, strike);

  if (kind === "hedge") {
    const value = -positionDelta(base, market);
    const b = bandAround(value, level, "shares");
    return {
      ...base,
      answer: {
        label: "Shares to trade (+ buy, − sell)",
        unit: "shares",
        value,
        ...b,
        step: 1,
        range: { min: -n, max: n },
      },
    };
  }
  if (kind === "event-vega") {
    const volDrop = dropDraw;
    const value = s * n * now.vega * -volDrop;
    const after = optionAt(side, { ...market, volPct: market.volPct - volDrop }, strike).value;
    const reprice = s * n * (after - now.value);
    const b = bandAround(value, level, "$");
    return {
      ...base,
      volDrop,
      reprice,
      answer: {
        label: "Position change, $ (vega estimate)",
        unit: "$",
        value,
        ...b,
        step: 1,
        range: dollarRange(value, reprice),
      },
    };
  }
  if (kind === "pnl-explain") {
    const share = level === 5 ? 0.04 + moveDraw * 0.06 : 0.01 + moveDraw * 0.04;
    const spotMove = moveDir * Math.max(0.5, Math.round(market.spot * share * 2) / 2);
    const daysPassed = dtDraw;
    const value =
      s *
      n *
      (now.delta * spotMove + 0.5 * now.gamma * spotMove * spotMove + now.theta * daysPassed);
    const later = optionAt(
      side,
      { ...market, spot: market.spot + spotMove, days: market.days - daysPassed },
      strike,
    ).value;
    const reprice = s * n * (later - now.value);
    const b = bandAround(value, level, "$");
    return {
      ...base,
      spotMove,
      daysPassed,
      reprice,
      answer: {
        label: "Predicted position change, $",
        unit: "$",
        value,
        ...b,
        step: 1,
        range: dollarRange(value, reprice),
      },
    };
  }
  if (kind === "rebalance") {
    const share = 0.02 + moveDraw * 0.06;
    const spotMove = moveDir * Math.max(1, Math.round(market.spot * share));
    const hedgeShares = Math.round(-positionDelta(base, market));
    const moved = { ...market, spot: market.spot + spotMove };
    const value = -positionDelta(base, moved) - hedgeShares;
    const gammaGuess = -s * n * now.gamma * spotMove;
    const b = bandAround(value, level, "shares");
    return {
      ...base,
      spotMove,
      hedgeShares,
      gammaGuess,
      answer: {
        label: "Shares to trade now (+ buy, − sell)",
        unit: "shares",
        value,
        ...b,
        step: 1,
        range: { min: -n, max: n },
      },
    };
  }
  throw new Error(`answerCase: ${kind} has no answer`);
}

function vegaLimitCase(
  base: BookCase,
  rand: () => number,
  witnessPct: number,
  witnessDays: number,
): BookCase {
  const level = base.level;
  const n = base.contracts * CONTRACT_MULTIPLIER;
  let witness = {
    strikePct: snapToGrid(witnessPct, VEGA_LIMIT_TRAVEL.strikePct.range, 1),
    days: snapToGrid(witnessDays, VEGA_LIMIT_TRAVEL.days.range, 1),
  };
  // Keep the witness where vega means something (at least $0.03 per share per vol point), so the
  // limit is never a few cents. Re-draws come last in the stream, so other draws do not shift.
  for (let i = 0; i < 16 && tradeVega(base, witness.strikePct, witness.days) < n * 0.03; i++) {
    witness = { strikePct: grid(rand, 90, 110, 1), days: grid(rand, 30, 300, 1) };
  }
  if (tradeVega(base, witness.strikePct, witness.days) < n * 0.03)
    witness = { strikePct: 100, days: 120 };
  const share = VEGA_LIMIT_SHARE[level];
  const at = tradeVega(base, witness.strikePct, witness.days);
  // Cap to the cent, so the witness sits mid-band: cap × (1 − share/2) ≈ the witness vega.
  const cap = Math.round((at / (1 - share / 2)) * 100) / 100;
  const capLow = Math.round(cap * (1 - share) * 100) / 100;
  const limit: LimitSpec = { cap, capLow, witness };
  if (level === 5) {
    const d = limitDelta(base, witness.strikePct, witness.days);
    const half = Math.max(8, 0.06 * Math.abs(d));
    // Whole shares, rounded inward, so the card shows the exact band.
    limit.delta = { low: Math.ceil(d - half), high: Math.floor(d + half) };
  }
  return { ...base, limit };
}

export type BookLevers = { answer: number; strikePct: number; days: number };

export function bookInside(c: BookCase, levers: BookLevers): boolean {
  if (c.answer) return levers.answer >= c.answer.low && levers.answer <= c.answer.high;
  const l = c.limit!;
  const v = tradeVega(c, levers.strikePct, levers.days);
  if (v < l.capLow || v > l.cap) return false;
  if (l.delta) {
    const d = limitDelta(c, levers.strikePct, levers.days);
    if (d < l.delta.low || d > l.delta.high) return false;
  }
  return true;
}

/** A slider state inside every band, on the slider grid. Used by the sweep, never shown. */
export function bookWitness(c: BookCase): BookLevers {
  if (c.answer)
    return {
      answer: Math.round(c.answer.value / c.answer.step) * c.answer.step,
      strikePct: 100,
      days: c.market.days,
    };
  return { answer: 0, ...c.limit!.witness };
}

/** Seeded start, on the grid, outside the band. Answer tasks start at 0 when that is outside. */
export function bookStart(caseId: number): BookLevers {
  const c = bookCase(caseId);
  const rand = rng(caseId * 1000 + BOOK_START_OFFSET);
  if (c.answer) {
    const zero = { answer: 0, strikePct: 100, days: c.market.days };
    if (!bookInside(c, zero)) return zero;
    const { range, step } = c.answer;
    for (let i = 0; i < 48; i++) {
      const v = snapToGrid(range.min + rand() * (range.max - range.min), range, step);
      if (!bookInside(c, { ...zero, answer: v })) return { ...zero, answer: v };
    }
    return { ...zero, answer: range.max };
  }
  for (let i = 0; i < 48; i++) {
    const t = VEGA_LIMIT_TRAVEL;
    const start = {
      answer: 0,
      strikePct: snapToGrid(t.strikePct.range.min + rand() * 40, t.strikePct.range, 1),
      days: snapToGrid(t.days.range.min + rand() * 358, t.days.range, 1),
    };
    if (!bookInside(c, start)) return start;
  }
  return { answer: 0, strikePct: 80, days: 7 };
}

const money = (v: number) => `$${Math.abs(v).toFixed(2)}`;
const sideWord = (c: BookCase) => (c.side === "call" ? "call" : "put");

/** Story first: who you are and who the client is. Illustrative. */
export function bookStory(c: BookCase): string {
  const m = c.market;
  const n = `${c.contracts} ${sideWord(c)} contract${c.contracts === 1 ? "" : "s"}`;
  switch (c.kind) {
    case "hedge":
      return c.position === "short"
        ? `You run the options book. ${cap(c.client)} bought ${n} from you on a $${m.spot} stock. Your book is now short those options, and your risk manager wants the book delta-flat before the close.`
        : `You run the options book. You bought ${n} from ${c.client} on a $${m.spot} stock. Your book is now long those options, and your risk manager wants the book delta-flat before the close.`;
    case "event-vega":
      return `You run the options book. Ahead of an earnings call you bought ${n} from ${c.client}, with implied vol bid up to ${m.volPct}%. Vol usually falls once the news is out, and your risk manager wants to know what that drop costs.`;
    case "pnl-explain":
      return `You run the options book and you are ${c.position} ${n} from a trade with ${c.client}. Each morning the desk explains yesterday's P&L line by line before anyone looks at the actual number.`;
    case "rebalance":
      return `You run the options book. ${cap(c.client)} bought ${n} from you, and you hedged with ${c.hedgeShares! >= 0 ? "a long" : "a short"} stock position so the book was delta-flat. Then the stock jumped.`;
    case "vega-limit":
      return `You run the options book. ${cap(c.client)} wants to buy ${n} on a $${m.spot} stock and lets you suggest the strike and the expiry. Your book has a vega limit for this trade, set by risk.`;
  }
}

function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The ask, with the held values the learner needs. No answer in it. */
export function bookTaskLine(c: BookCase): string {
  const m = c.market;
  const terms = `spot $${m.spot}, strike ${c.strike}, ${m.days} days, vol ${m.volPct}%, rate ${m.ratePct}%, yield ${m.divPct}%`;
  const pos = `${c.position} ${c.contracts} × 100 ${sideWord(c)}s`;
  switch (c.kind) {
    case "hedge":
      return `Book: ${pos} (${terms}). How many shares do you trade so the book's delta is zero? + buy, − sell.`;
    case "event-vega":
      return `Book: ${pos} (${terms}). Using vega, estimate the position's change in dollars if implied vol drops ${c.volDrop} points right after the call, before any time passes.`;
    case "pnl-explain":
      return `Book: ${pos} (${terms}). The stock moved ${c.spotMove! >= 0 ? "up" : "down"} ${money(c.spotMove!)} and ${c.daysPassed} day${c.daysPassed === 1 ? "" : "s"} passed, vol unchanged. Predict the position's change from delta, gamma and theta.`;
    case "rebalance":
      return `Book: ${pos} (${terms}), hedged ${c.hedgeShares! >= 0 ? "long" : "short"} ${Math.abs(c.hedgeShares!)} shares at $${m.spot}. The stock jumps ${c.spotMove! >= 0 ? "up" : "down"} $${Math.abs(c.spotMove!)} (nothing else moves). How many shares do you trade to be flat again? + buy, − sell.`;
    case "vega-limit": {
      const extra = c.limit!.delta
        ? ` Risk also wants the book's delta between ${c.limit!.delta.low} and ${c.limit!.delta.high} shares.`
        : "";
      return `Client buys ${c.contracts} × 100 ${sideWord(c)}s (spot $${m.spot}, vol ${m.volPct}%, rate ${m.ratePct}%, yield ${m.divPct}%). Pick a strike and an expiry so the trade's vega is at most $${c.limit!.cap.toFixed(2)} per vol point and at least $${c.limit!.capLow.toFixed(2)}.${extra}`;
    }
  }
}

export type BookStep = { title: string; body: string };

/** Type-mode method per kind. Held inputs are in the task line; the answer is never printed. */
export function bookTypeSteps(c: BookCase): BookStep[] {
  const greeks = {
    title: "1. Read the Greeks of one option",
    body: `Use Black-76 at the held inputs (F = S·exp((r−q)T), T = days ÷ 365): spot delta exp(−qT)·N(d1)${c.side === "put" ? " − exp(−qT) for a put" : ""}, gamma, vega per vol point and theta per day, as on the Greeks page.`,
  };
  const size = {
    title: "2. Scale to the position",
    body: `Multiply by contracts × 100 shares per contract, and by +1 if the book is long the options or −1 if short. This book is ${c.position}.`,
  };
  switch (c.kind) {
    case "hedge":
      return [
        greeks,
        size,
        {
          title: "3. Flatten",
          body: "The book's delta in shares is sign × contracts × 100 × Δ. Trade the opposite number of shares: buy if the book's delta is negative, sell if positive.",
        },
      ];
    case "event-vega":
      return [
        greeks,
        size,
        {
          title: "3. Apply the vol move",
          body: "Change ≈ position vega × (vol change in points). A drop is a negative change, so a long-vega book loses.",
        },
      ];
    case "pnl-explain":
      return [
        greeks,
        size,
        {
          title: "3. Add the pieces",
          body: "Change ≈ Δ·ΔS + ½·Γ·ΔS² + Θ·(days passed), all per share, then scaled. Once you are inside, the card shows a full Black-76 reprice so you can see what the Greeks missed.",
        },
      ];
    case "rebalance":
      return [
        greeks,
        size,
        {
          title: "3. New delta, new hedge",
          body: "Reprice delta at the new spot (same days and vol). The new hedge is minus the book's new delta; trade the difference from the shares you hold. Γ × ΔS × position size is a first guess for that difference.",
        },
      ];
    case "vega-limit":
      return [
        {
          title: "1. Trade vega",
          body: "Trade vega = contracts × 100 × S·exp(−qT)·φ(d1)·√T / 100, in dollars per vol point. It is largest near the money and grows with days.",
        },
        {
          title: "2. Steer it",
          body: "Too much vega: move the strike away from the money or shorten the expiry. Too little: the opposite. Stay at or under the cap and above the floor.",
        },
        ...(c.limit?.delta
          ? [
              {
                title: "3. Mind the delta",
                body: "The strike also sets delta. The book is short these options, so its delta in shares is −contracts × 100 × Δ. Strike moves delta far more than days do.",
              },
            ]
          : []),
      ];
  }
}
