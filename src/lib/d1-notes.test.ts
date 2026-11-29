import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { d1d2, forwardPrice, normCdf } from "./black76.ts";
import { atmForwardDeltaNote, dissectD1 } from "./d1-notes.ts";

describe("dissectD1", () => {
  it("matches d1d2 and N(·) at a few quotes", () => {
    const quotes = [
      { S: 100, r: 0.04, q: 0.015, days: 30, Kpct: 1, vol: 0.25 },
      { S: 100, r: 0.04, q: 0.015, days: 30, Kpct: 0.9, vol: 0.35 },
      { S: 80, r: 0.0525, q: 0.02, days: 180, Kpct: 1.1, vol: 0.18 },
    ];
    for (const q of quotes) {
      const T = q.days / 365;
      const F = forwardPrice(q.S, q.r, q.q, T);
      const K = F * q.Kpct;
      const parts = dissectD1(F, K, q.vol, T);
      const { d1, d2 } = d1d2(F, K, T, q.vol);
      assert.ok(Math.abs(parts.d1 - d1) < 1e-12, "d1");
      assert.ok(Math.abs(parts.d2 - d2) < 1e-12, "d2");
      assert.ok(Math.abs(parts.nd1 - normCdf(d1)) < 1e-12, "N(d1)");
      assert.ok(Math.abs(parts.nd2 - normCdf(d2)) < 1e-12, "N(d2)");
      assert.ok(Math.abs(parts.d1 - parts.d2 - parts.volLife) < 1e-12, "d2 = d1 − σ√T");
      assert.ok(Math.abs(parts.logFk + parts.halfVar - parts.d1 * parts.volLife) < 1e-12, "reassemble");
    }
  });
});


describe("atmForwardDeltaNote", () => {
  const T = 30 / 365;
  const vol = 0.25;
  const S = 100;
  const r = 0.04;
  const q = 0.015;
  const F = forwardPrice(S, r, q, T);

  it("at K = F, d1 is ½σ√T and N(d1) is above 0.5 while N(d2) is below", () => {
    const note = atmForwardDeltaNote(F, vol, T, { spot: S, rate: r, dividend: q });
    const half = 0.5 * vol * Math.sqrt(T);
    assert.ok(Math.abs(note.atForward.d1 - half) < 1e-12);
    assert.ok(Math.abs(note.atForward.d2 + half) < 1e-12);
    assert.ok(note.atForward.nd1 > 0.5);
    assert.ok(note.atForward.nd2 < 0.5);
    assert.ok(note.atForward.nd1 - note.atForward.nd2 > 0);
    const dfq = Math.exp(-q * T);
    assert.ok(Math.abs(note.atForward.spotDelta - dfq * note.atForward.nd1) < 1e-12);
    assert.ok(note.atSpot);
    assert.equal(note.atSpot!.strike, S);
    // F > S when r > q, so K = S is a slightly ITM call: N(d1) larger than at K = F.
    assert.ok(F > S);
    assert.ok(note.atSpot!.nd1 > note.atForward.nd1);
  });

  it("the N(d1) − N(d2) gap at K = F grows with σ√T", () => {
    const short = atmForwardDeltaNote(F, 0.15, 14 / 365);
    const long = atmForwardDeltaNote(F, 0.4, 180 / 365);
    const shortGap = short.atForward.nd1 - short.atForward.nd2;
    const longGap = long.atForward.nd1 - long.atForward.nd2;
    assert.ok(long.atForward.volLife > short.atForward.volLife);
    assert.ok(longGap > shortGap);
    assert.ok(long.atForward.nd1 > short.atForward.nd1);
    assert.ok(long.atForward.nd2 < short.atForward.nd2);
  });

  it("K = S agrees with K = F when r = q, so F = S", () => {
    const Fflat = forwardPrice(S, 0.03, 0.03, T);
    assert.ok(Math.abs(Fflat - S) < 1e-12);
    const note = atmForwardDeltaNote(Fflat, vol, T, { spot: S, rate: 0.03, dividend: 0.03 });
    assert.ok(note.atSpot);
    assert.ok(Math.abs(note.atSpot!.nd1 - note.atForward.nd1) < 1e-12);
    assert.ok(Math.abs(note.atSpot!.nd2 - note.atForward.nd2) < 1e-12);
  });
});
