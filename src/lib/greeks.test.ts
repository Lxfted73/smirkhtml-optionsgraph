import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { d1d2, discount, forwardPrice, greeksAt, normCdf, normPdf, quoteAt } from "./black76.ts";

/** A reference normal CDF that shares no code with the app's: Φ(x) = ½(1 + erf(x/√2)), erf by its Taylor series. */
function phi(x: number): number {
  const z = x / Math.SQRT2;
  let sum = 0;
  let term = z;
  for (let n = 0; n < 300; n++) {
    sum += term / (2 * n + 1);
    term = (-term * z * z) / (n + 1);
    if (Math.abs(term) < 1e-20) break;
  }
  return 0.5 * (1 + (2 / Math.sqrt(Math.PI)) * sum);
}

function price(
  side: "call" | "put",
  S: number,
  K: number,
  T: number,
  r: number,
  q: number,
  vol: number,
): number {
  const F = S * Math.exp((r - q) * T);
  const d1 = (Math.log(F / K) + 0.5 * vol * vol * T) / (vol * Math.sqrt(T));
  const d2 = d1 - vol * Math.sqrt(T);
  const df = Math.exp(-r * T);
  return side === "call" ? df * (F * phi(d1) - K * phi(d2)) : df * (K * phi(-d2) - F * phi(-d1));
}

const CASES: { S: number; K: number; days: number; r: number; q: number; vol: number }[] = [
  { S: 100, K: 100, days: 30, r: 0.04, q: 0.015, vol: 0.22 },
  { S: 100, K: 90, days: 30, r: 0.04, q: 0.015, vol: 0.28 },
  { S: 100, K: 110, days: 90, r: 0.02, q: 0, vol: 0.18 },
  { S: 250, K: 240, days: 180, r: 0.06, q: 0.03, vol: 0.35 },
  { S: 50, K: 55, days: 7, r: 0, q: 0, vol: 0.45 },
  { S: 100, K: 100, days: 365, r: 0.08, q: 0.04, vol: 0.12 },
];

const rel = (a: number, b: number, abs = 1e-6, tol = 2e-4) =>
  Math.abs(a - b) <= abs + tol * Math.abs(b);

describe("reference CDF", () => {
  it("the test's own CDF is accurate and the app's is close", () => {
    assert.ok(Math.abs(phi(0) - 0.5) < 1e-15);
    assert.ok(Math.abs(phi(1.96) - 0.9750021048517795) < 1e-12);
    for (const x of [-3, -1, -0.2, 0.4, 2.5])
      assert.ok(Math.abs(normCdf(x) - phi(x)) < 2e-7, String(x));
    assert.ok(Math.abs(normPdf(0) - 0.3989422804014327) < 1e-15);
  });
  it("the reference pricer matches the app's quoteAt", () => {
    for (const c of CASES) {
      const T = c.days / 365;
      const F = forwardPrice(c.S, c.r, c.q, T);
      const quote = quoteAt(F, c.K, T, c.r, c.q, c.vol);
      assert.ok(Math.abs(quote.call - price("call", c.S, c.K, T, c.r, c.q, c.vol)) < 1e-4);
      assert.ok(Math.abs(quote.put - price("put", c.S, c.K, T, c.r, c.q, c.vol)) < 1e-4);
    }
  });
});

describe("Greeks against finite differences of the price", () => {
  for (const c of CASES) {
    const T = c.days / 365;
    const g = greeksAt(c.S, c.K, T, c.r, c.q, c.vol);
    const name = `S=${c.S} K=${c.K} ${c.days}d r=${c.r} q=${c.q} σ=${c.vol}`;
    for (const side of ["call", "put"] as const) {
      const p = (S = c.S, K = c.K, t = T, r = c.r, q = c.q, v = c.vol) =>
        price(side, S, K, t, r, q, v);
      it(`${side} delta: ${name}`, () => {
        const h = 0.001 * c.S;
        const fd = (p(c.S + h) - p(c.S - h)) / (2 * h);
        assert.ok(rel(side === "call" ? g.callDelta : g.putDelta, fd), `${g.callDelta} vs ${fd}`);
      });
      it(`${side} gamma: ${name}`, () => {
        const h = 0.001 * c.S;
        const fd = (p(c.S + h) - 2 * p(c.S) + p(c.S - h)) / (h * h);
        assert.ok(rel(g.gamma, fd, 1e-6, 1e-3), `${g.gamma} vs ${fd}`);
      });
      it(`${side} vega per vol point: ${name}`, () => {
        const h = 0.0005;
        const fd =
          (p(c.S, c.K, T, c.r, c.q, c.vol + h) - p(c.S, c.K, T, c.r, c.q, c.vol - h)) /
          (2 * h) /
          100;
        assert.ok(rel(g.vega, fd), `${g.vega} vs ${fd}`);
      });
      it(`${side} theta per day: ${name}`, () => {
        const h = Math.min(0.5 / 365, T / 50);
        const fd = -(p(c.S, c.K, T + h) - p(c.S, c.K, T - h)) / (2 * h) / 365;
        assert.ok(
          rel(side === "call" ? g.callTheta : g.putTheta, fd, 1e-6, 5e-4),
          `${g.callTheta} ${g.putTheta} vs ${fd}`,
        );
      });
      it(`${side} rho per 1%: ${name}`, () => {
        const h = 0.0005;
        const fd = (p(c.S, c.K, T, c.r + h) - p(c.S, c.K, T, c.r - h)) / (2 * h) / 100;
        assert.ok(
          rel(side === "call" ? g.callRho : g.putRho, fd),
          `${g.callRho} ${g.putRho} vs ${fd}`,
        );
      });
    }
    it(`identities: ${name}`, () => {
      // call delta minus put delta = exp(−qT); parity of theta and rho from C − P = S·exp(−qT) − K·exp(−rT)
      assert.ok(Math.abs(g.callDelta - g.putDelta - Math.exp(-c.q * T)) < 1e-12);
      const parityTheta = (c.q * c.S * Math.exp(-c.q * T) - c.r * c.K * discount(c.r, T)) / 365;
      assert.ok(Math.abs(g.callTheta - g.putTheta - parityTheta) < 1e-9);
      assert.ok(Math.abs(g.callRho - g.putRho - (c.K * T * discount(c.r, T)) / 100) < 1e-9);
      assert.ok(g.gamma > 0 && g.vega > 0);
      assert.ok(g.callDelta > 0 && g.callDelta < 1 && g.putDelta < 0 && g.putDelta > -1);
      const { d1 } = d1d2(forwardPrice(c.S, c.r, c.q, T), c.K, T, c.vol);
      assert.ok(Math.abs(g.callDelta - Math.exp(-c.q * T) * normCdf(d1)) < 1e-12);
    });
  }
});
