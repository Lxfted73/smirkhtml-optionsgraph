import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { forwardPrice, greeksAt, quoteAt } from "./black76.ts";
import {
  STRATEGIES_EXAMPLE,
  callsToShort,
  deltaHedgeAt,
  legPnl,
  strategyBreakeven,
  strategyCap,
  strategyCaption,
  strategyFloor,
  putsToLong,
  strategyBook,
  strategyPayoff,
  strategyPnl,
  strategyPremium,
} from "./strategies.ts";

describe("strategy identities", () => {
  const book = strategyBook();

  it("computes premia and deltas from Black-76, not invented figures", () => {
    const { spot, ratePct, divPct, days, volPct, putStrike, callStrike } = STRATEGIES_EXAMPLE;
    const time = days / 365;
    const rate = ratePct / 100;
    const dividend = divPct / 100;
    const vol = volPct / 100;
    const forward = forwardPrice(spot, rate, dividend, time);
    const putQ = quoteAt(forward, putStrike, time, rate, dividend, vol);
    const callQ = quoteAt(forward, callStrike, time, rate, dividend, vol);
    const atmG = greeksAt(spot, forward, time, rate, dividend, vol);
    assert.equal(book.put, putQ.put);
    assert.equal(book.call, callQ.call);
    assert.equal(book.atmStrike, forward);
    assert.equal(book.atmCallDelta, atmG.callDelta);
    assert.equal(book.atmPutDelta, atmG.putDelta);
    assert.ok(book.put > 0 && book.call > 0);
  });

  it("makes a collar the sum of a protective put and a short call", () => {
    for (const s of [80, 95, 100, 105, 120]) {
      const put = strategyPayoff(s, "protective-put", book.putStrike, book.callStrike);
      const shortCall = -Math.max(s - book.callStrike, 0);
      const collar = strategyPayoff(s, "collar", book.putStrike, book.callStrike);
      assert.ok(Math.abs(collar - (put + shortCall)) < 1e-12, String(s));
    }
  });

  it("floors a protective put at the put strike and caps a covered call at the call strike", () => {
    for (const s of [70, 80, 90, 94.9]) {
      assert.equal(strategyPayoff(s, "protective-put", 95, 105), 95);
    }
    for (const s of [105, 110, 130]) {
      assert.equal(strategyPayoff(s, "covered-call", 95, 105), 105);
    }
    assert.equal(strategyPayoff(100, "protective-put", 95, 105), 100);
    assert.equal(strategyPayoff(100, "covered-call", 95, 105), 100);
    assert.equal(strategyPayoff(90, "collar", 95, 105), 95);
    assert.equal(strategyPayoff(110, "collar", 95, 105), 105);
  });

  it("treats a covered-call credit as a negative premium, a collar as put minus call", () => {
    assert.equal(strategyPremium("protective-put", book.put, book.call), book.put);
    assert.equal(strategyPremium("covered-call", book.put, book.call), -book.call);
    assert.equal(strategyPremium("collar", book.put, book.call), book.put - book.call);
    const pnl = strategyPnl(95, "protective-put", book);
    assert.equal(pnl, 95 - book.spot - book.put);
  });

  it("sizes a 100-share delta hedge so net delta is zero, and restates it after a spot move", () => {
    const nCall = callsToShort(book.shares, book.atmCallDelta);
    const nPut = putsToLong(book.shares, book.atmPutDelta);
    assert.ok(Math.abs(book.shares - nCall * book.atmCallDelta) < 1e-10);
    assert.ok(Math.abs(book.shares + nPut * book.atmPutDelta) < 1e-10);
    const start = deltaHedgeAt(book, book.spot);
    const up = deltaHedgeAt(book, book.spot + 5);
    assert.equal(start.callsToSell, nCall);
    assert.ok(Math.abs(start.callContracts * 100 - start.callsToSell) < 1e-12);
    assert.ok(up.callDelta > start.callDelta);
    assert.ok(up.callsToSell < start.callsToSell);
  });
});

describe("payoff chart helpers (floor, cap, breakeven, legs)", () => {
  const b = strategyBook();
  it("protective put: floor = put strike − spot − put premium, breakeven = spot + premium, no cap", () => {
    assert.ok(
      Math.abs(strategyFloor("protective-put", b)! - (b.putStrike - b.spot - b.put)) < 1e-9,
    );
    assert.equal(strategyCap("protective-put", b), null);
    assert.ok(Math.abs(strategyBreakeven("protective-put", b) - (b.spot + b.put)) < 1e-6);
  });
  it("covered call: no floor, cap = call strike − spot + credit, breakeven = spot − credit", () => {
    assert.equal(strategyFloor("covered-call", b), null);
    assert.ok(Math.abs(strategyCap("covered-call", b)! - (b.callStrike - b.spot + b.call)) < 1e-9);
    assert.ok(Math.abs(strategyBreakeven("covered-call", b) - (b.spot - b.call)) < 1e-6);
  });
  it("collar: floor and cap both set; the package P/L is the stock plus both legs", () => {
    assert.ok(strategyFloor("collar", b)! < 0 && strategyCap("collar", b)! > 0);
    for (const s of [70, 95, 100, 105, 130]) {
      const legs = legPnl(s, "collar", b);
      assert.ok(
        Math.abs(strategyPnl(s, "collar", b) - (s - b.spot + legs.put! + legs.call!)) < 1e-9,
      );
    }
    assert.equal(legPnl(100, "protective-put", b).call, null);
    assert.equal(legPnl(100, "covered-call", b).put, null);
  });
  it("caption numbers come from the book", () => {
    const pp = strategyCaption(
      strategyFloor("protective-put", b),
      null,
      strategyBreakeven("protective-put", b),
    );
    assert.ok(pp.includes((b.spot - b.putStrike + b.put).toFixed(2)));
    assert.ok(pp.includes((b.spot + b.put).toFixed(2)));
    assert.match(strategyCaption(null, 5, 99), /not capped/);
  });
});
