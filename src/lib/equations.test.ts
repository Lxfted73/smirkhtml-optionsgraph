import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PAGE_EQUATIONS, SYMBOLS, symbolsIn } from "./equations.ts";
import { LEVER_DEFINITIONS } from "./lever-definitions.ts";
import { readFileSync } from "node:fs";

describe("equation symbols", () => {
  it("every symbol shown in an equation has a definition and is listed under it", () => {
    for (const [page, { equations, where }] of Object.entries(PAGE_EQUATIONS)) {
      for (const eq of equations) {
        for (const sym of symbolsIn(eq.formula)) {
          assert.ok(SYMBOLS[sym], `${page}: "${eq.formula}" uses ${sym} with no definition`);
          assert.ok(where.includes(sym), `${page}: ${sym} in "${eq.formula}" is not in the where list`);
        }
      }
      for (const sym of where) assert.ok(SYMBOLS[sym], `${page}: where lists unknown ${sym}`);
      assert.equal(new Set(where).size, where.length, `${page}: duplicate in where`);
    }
  });

  it("every definition has a meaning and units", () => {
    for (const [id, def] of Object.entries(SYMBOLS)) {
      assert.ok(def.meaning.trim().length > 10, id);
      assert.ok(def.units.trim().length > 3, id);
    }
  });

  it("lever symbols take their text from the lever map", () => {
    for (const [id, def] of Object.entries(SYMBOLS)) {
      if (!def.lever) continue;
      assert.equal(def.meaning, LEVER_DEFINITIONS[def.lever].definition, id);
      assert.equal(def.units, LEVER_DEFINITIONS[def.lever].units, id);
    }
    // every variable a slider's definition names is a symbol here
    for (const sym of ["S", "T", "r", "q", "σATM"]) assert.equal(SYMBOLS[sym].symbol, sym);
    assert.equal(SYMBOLS.α.symbol, "α (slope)");
    assert.equal(SYMBOLS.β.symbol, "β (curvature)");
  });

  it("covers the symbols the brief asks for", () => {
    for (const sym of ["S", "K", "F", "σ", "T", "r", "q", "d1", "d2", "N", "exp"]) assert.ok(SYMBOLS[sym], sym);
    assert.match(SYMBOLS.T.units, /days ÷ 365/);
    assert.match(SYMBOLS.exp.meaning, /2\.71828/);
  });

  it("the Price equation set is the Black-76 call and put", () => {
    const text = PAGE_EQUATIONS.price.equations.map((e) => e.formula).join("\n");
    assert.match(text, /F = S·exp\(\(r−q\)T\)/);
    assert.match(text, /C = DF·\[F·N\(d1\) − K·N\(d2\)\]/);
    assert.match(text, /P = DF·\[K·N\(−d2\) − F·N\(−d1\)\]/);
  });

  it("the IV equation set is the defining identity and Black-76", () => {
    const text = PAGE_EQUATIONS.iv.equations.map((e) => e.formula).join("\n");
    assert.match(text, /C_model\(σ\) = C_mkt/);
    assert.match(text, /C_model = exp\(−rT\)·\[F·N\(d1\) − K·N\(d2\)\]/);
    assert.match(text, /d1 = \[ln\(F\/K\) \+ ½σ²T\] \/ \(σ√T\)/);
    assert.match(text, /d2 = d1 − σ√T/);
    assert.doesNotMatch(text, /σ\(k\)/);
    assert.match(PAGE_EQUATIONS.iv.equations[0].label, /no closed form/i);
  });

  it("every page's guide shows its equations", () => {
    for (const file of ["index", "price", "delta", "smile", "iv", "greeks", "strategies", "book"]) {
      const src = readFileSync(new URL(`../routes/${file}.tsx`, import.meta.url), "utf8");
      assert.match(src, /equations=\{PAGE_EQUATIONS\.\w+\}/, file);
    }
  });
});
