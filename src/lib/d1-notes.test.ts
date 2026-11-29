import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { d1d2, forwardPrice, normCdf } from "./black76.ts";
import { dissectD1 } from "./d1-notes.ts";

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
