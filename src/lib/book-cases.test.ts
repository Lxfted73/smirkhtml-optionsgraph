import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CASE_LEVELS, CASE_MAX, CASE_MIN } from "./case-number.ts";
import { greeksAt, forwardPrice, quoteAt } from "./black76.ts";
import {
  BOOK_KINDS,
  BOOK_TOLERANCE,
  CONTRACT_MULTIPLIER,
  VEGA_LIMIT_TRAVEL,
  bookCase,
  bookInside,
  bookStart,
  bookStory,
  bookTaskLine,
  bookTypeSteps,
  bookWitness,
  optionAt,
  positionDelta,
  tradeVega,
  type BookCase,
  type BookKind,
} from "./book-cases.ts";

function firstOf(kind: BookKind, from = CASE_MIN): BookCase {
  for (let id = from; id <= CASE_MAX; id++) {
    const c = bookCase(id);
    if (c.kind === kind) return c;
  }
  throw new Error(kind);
}

describe("Book cases", () => {
  it("optionAt is Black-76 in spot terms with a flat vol", () => {
    const m = { spot: 100, ratePct: 4, divPct: 1.5, days: 30, volPct: 25 };
    const t = 30 / 365;
    const F = forwardPrice(100, 0.04, 0.015, t);
    const q = quoteAt(F, 105, t, 0.04, 0.015, 0.25);
    const g = greeksAt(100, 105, t, 0.04, 0.015, 0.25);
    const o = optionAt("put", m, 105);
    assert.equal(o.value, q.put);
    assert.equal(o.delta, g.putDelta);
    assert.equal(o.vega, g.vega);
    assert.equal(o.theta, g.putTheta);
  });

  it("hedge: shares to trade are minus the book's delta (contracts × 100 × spot delta × sign)", () => {
    const c = firstOf("hedge");
    const one = optionAt(c.side, c.market, c.strike);
    const sgn = c.position === "long" ? 1 : -1;
    assert.equal(c.answer!.value, -(sgn * c.contracts * CONTRACT_MULTIPLIER * one.delta));
    // A short call book is short delta, so the hedge buys shares.
    if (c.position === "short" && c.side === "call") assert.ok(c.answer!.value > 0);
  });

  it("event vega: estimate is position vega × drop; the reprice is Black-76 at the lower vol", () => {
    const c = firstOf("event-vega");
    const one = optionAt(c.side, c.market, c.strike);
    const n = c.contracts * CONTRACT_MULTIPLIER;
    assert.equal(c.position, "long");
    assert.ok(Math.abs(c.answer!.value - n * one.vega * -c.volDrop!) < 1e-9);
    const after = optionAt(
      c.side,
      { ...c.market, volPct: c.market.volPct - c.volDrop! },
      c.strike,
    ).value;
    assert.ok(Math.abs(c.reprice! - n * (after - one.value)) < 1e-9);
    assert.ok(c.answer!.value < 0 && c.reprice! < 0, "a long-vega book loses when vol drops");
  });

  it("P&L explain: Δ·dS + ½Γ·dS² + Θ·dt, compared with a full reprice", () => {
    const c = firstOf("pnl-explain", 30000);
    const one = optionAt(c.side, c.market, c.strike);
    const sgn = c.position === "long" ? 1 : -1;
    const n = sgn * c.contracts * CONTRACT_MULTIPLIER;
    const dS = c.spotMove!;
    const est = n * (one.delta * dS + 0.5 * one.gamma * dS * dS + one.theta * c.daysPassed!);
    assert.ok(Math.abs(c.answer!.value - est) < 1e-9);
    const later = optionAt(
      c.side,
      { ...c.market, spot: c.market.spot + dS, days: c.market.days - c.daysPassed! },
      c.strike,
    ).value;
    assert.ok(Math.abs(c.reprice! - n * (later - one.value)) < 1e-9);
    // Small moves: the Greeks explain most of it (within 25% here).
    const share = Math.abs(c.reprice! - est) / Math.max(1, Math.abs(c.reprice!));
    assert.ok(share < 0.25 || c.level === 5, `unexplained ${share}`);
  });

  it("rebalance: exact from the new delta, gamma first guess alongside", () => {
    const c = firstOf("rebalance");
    const moved = { ...c.market, spot: c.market.spot + c.spotMove! };
    assert.equal(c.hedgeShares, Math.round(-positionDelta(c, c.market)));
    assert.ok(Math.abs(c.answer!.value - (-positionDelta(c, moved) - c.hedgeShares!)) < 1e-9);
    assert.equal(Math.sign(c.gammaGuess!), Math.sign(c.answer!.value));
  });

  it("vega limit: the witness strike and tenor fit; vega is largest near the money", () => {
    const c = firstOf("vega-limit");
    const w = c.limit!.witness;
    const v = tradeVega(c, w.strikePct, w.days);
    assert.ok(v <= c.limit!.cap && v >= c.limit!.capLow);
    assert.ok(tradeVega(c, 100, 120) > tradeVega(c, 80, 120));
    assert.ok(tradeVega(c, 100, 300) > tradeVega(c, 100, 30));
    assert.ok(firstOf("vega-limit", 50000).limit!.delta, "L5 adds a delta row");
  });

  it("levels use the planned kinds, and bands tighten", () => {
    for (const level of CASE_LEVELS) {
      const seen = new Set<BookKind>();
      for (let s = 0; s < 400; s++) seen.add(bookCase(level * 10000 + s).kind);
      assert.deepEqual([...seen].sort(), [...BOOK_KINDS[level]].sort(), `L${level}`);
    }
    for (const level of [2, 3, 4, 5] as const) {
      assert.ok(BOOK_TOLERANCE[level].share < BOOK_TOLERANCE[(level - 1) as 1 | 2 | 3 | 4].share);
    }
  });

  it("sweep: every case 10000–59999 is winnable on the slider grid and in Type, and starts outside", () => {
    const bad: string[] = [];
    for (let id = CASE_MIN; id <= CASE_MAX; id++) {
      const c = bookCase(id);
      const w = bookWitness(c);
      if (c.answer) {
        const a = c.answer;
        if (!(w.answer >= a.range.min && w.answer <= a.range.max)) bad.push(`${id} range`);
        if (!Number.isInteger(w.answer)) bad.push(`${id} grid`);
        if (!(a.high - a.low >= 1)) bad.push(`${id} band < 1 step`);
      } else {
        const t = VEGA_LIMIT_TRAVEL;
        if (!(
          w.strikePct >= t.strikePct.range.min &&
          w.strikePct <= t.strikePct.range.max &&
          w.days >= t.days.range.min &&
          w.days <= t.days.range.max
        ))
          bad.push(`${id} travel`);
        if (!Number.isInteger(w.strikePct) || !Number.isInteger(w.days)) bad.push(`${id} grid`);
      }
      if (!bookInside(c, w)) bad.push(`${id} witness`);
      if (bookInside(c, bookStart(id))) bad.push(`${id} start`);
      if (bad.length > 20) break;
    }
    assert.equal(bad.length, 0, bad.join(", "));
  });

  it("story comes first and the task line holds the inputs but never the answer", () => {
    for (const id of [10003, 20412, 31000, 41234, 41235, 55556, 55557]) {
      const c = bookCase(id);
      const story = bookStory(c);
      assert.match(story, /You run the options book/);
      const text =
        bookTaskLine(c) +
        bookTypeSteps(c)
          .map((s) => s.body)
          .join(" ");
      if (c.answer) {
        for (const v of [c.answer.value, Math.round(c.answer.value)]) {
          assert.ok(!text.includes(Math.abs(v).toFixed(0)) || Math.abs(v) < 10, `${id} leaks ${v}`);
        }
        assert.ok(text.includes(String(c.market.spot)));
        assert.ok(text.includes(`${c.market.volPct}%`));
      } else {
        assert.ok(!text.includes(`${c.limit!.witness.days} days`));
      }
    }
  });

  it("the page is last in the nav and is framed as teaching", () => {
    const ui = readFileSync(new URL("../components/desk-ui.tsx", import.meta.url), "utf8");
    const order = ["/greeks", "/strategies", "/book"].map((p) => ui.indexOf(`to: "${p}"`));
    assert.ok(order.every((i) => i > 0));
    assert.deepEqual(
      [...order].sort((a, b) => a - b),
      order,
    );
    const page = readFileSync(new URL("../routes/book.tsx", import.meta.url), "utf8");
    assert.match(page, /not advice/);
    assert.match(page, /hideBand: true/);
    assert.match(page, /<TypePanel/);
  });
});
