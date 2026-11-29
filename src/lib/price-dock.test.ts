import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TALE_ORDER, taleLabel } from "./price-stories.ts";

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("Price dock and story picker", () => {
  it("the pinned Price chart is at most 18svh / 11rem on phones", () => {
    const m = src("components/desk-ui.tsx").match(/compact === "tight"\s*\?\s*"h-\[(\d+)svh\] max-h-\[(\d+)rem\]/);
    assert.ok(m, "tight ChartFrame class");
    assert.ok(Number(m[1]) <= 18 && Number(m[2]) <= 11, `${m[1]}svh / ${m[2]}rem`);
  });
  it("Stock and Feed mill live only inside the 8-story picker, not as separate buttons", () => {
    assert.equal(TALE_ORDER.length, 8);
    assert.ok(TALE_ORDER.map(taleLabel).includes("Feed mill"));
    assert.ok(TALE_ORDER.map(taleLabel).includes("Stock"));
    const price = src("routes/price.tsx");
    assert.doesNotMatch(price, /label="(Feed mill|Stock)"/);
    assert.match(price, /data-testid="price-story-select"/);
  });
});

import { FUTURES_TALES, TALE_CHOICES, priceCaseText, priceTaskLine, shortNoun } from "./price-story-view.ts";
import { priceLiveCase } from "./case-live.ts";
import { hasKind } from "./case-constraints.ts";

describe("Price story choice rewrites all case text", () => {
  const ids = Array.from({ length: 500 }, (_, i) => 10000 + i * 97);
  it("Random is first (the default) and every story is offered", () => {
    assert.equal(TALE_CHOICES[0], "random");
    assert.equal(TALE_CHOICES.length, 9);
    assert.match(src("routes/price.tsx"), /useState<TaleChoice>\("random"\)/);
  });
  it("never pairs an equity story with a futures quote, under any choice", () => {
    for (const id of ids) {
      const live = priceLiveCase(id);
      const futures = hasKind(live.constraint, "futures");
      for (const choice of TALE_CHOICES) {
        const t = priceCaseText(id, choice);
        if (!futures) continue;
        if (choice === "random") assert.ok(FUTURES_TALES.includes(t.tale), `${id} random picked ${t.tale}`);
        const all = `${t.story} ${t.constraintLine} ${Object.values(t.nouns.labels).join(" ")}`;
        assert.doesNotMatch(all, /share price|software|earnings month|little or no dividend|This is a futures option/i, `${id} ${choice}`);
        assert.match(t.constraintLine, /q = r/);
        assert.match(t.nouns.labels.div, /equal to the rate/);
      }
    }
  });
  it("a business story renames levers, task line and held names, and never says earnings or dividend", () => {
    for (const id of ids) {
      const live = priceLiveCase(id);
      for (const choice of TALE_CHOICES.filter((c) => c !== "random" && c !== "stock")) {
        const t = priceCaseText(id, choice);
        const text = `${t.story} ${t.constraintLine} ${priceTaskLine(live.level as 1, t.nouns)} ${Object.values(t.nouns.labels).map(shortNoun).join(" ")}`;
        assert.doesNotMatch(text, /earnings|dividend|share price/i, `${id} ${choice}: ${text}`);
        assert.equal(t.tale, choice);
      }
    }
  });
  it("the story choice never changes the numbers", () => {
    for (const id of ids.slice(0, 80)) {
      const before = JSON.stringify(priceLiveCase(id));
      for (const choice of TALE_CHOICES) priceCaseText(id, choice);
      assert.equal(JSON.stringify(priceLiveCase(id)), before);
    }
    assert.doesNotMatch(src("lib/price-story-view.ts"), /target\s*=|\.low\s*=|\.high\s*=/);
  });
  it("Random on a non-futures case keeps the seeded equity scenario and its noun pack", () => {
    for (const id of ids) {
      if (hasKind(priceLiveCase(id).constraint, "futures")) continue;
      const t = priceCaseText(id, "random");
      assert.ok(t.line, `${id}`);
      assert.equal(t.tale, "stock");
    }
  });
});

describe("Price chart tooltip on phones", () => {
  it("is one compact line, pinned to the top, clamped in the plot, live call/put only", () => {
    const ui = src("components/desk-ui.tsx");
    const price = ui.slice(ui.indexOf("export function PriceChart"), ui.indexOf("export function PriceChart") + 4000);
    assert.match(price, /<ChartTip compact inline only=\{\["Call", "Put"\]\} \/>/);
    assert.match(price, /allowEscapeViewBox=\{\{ x: false, y: false \}\}/);
    assert.match(price, /position=\{\{ y: 0 \}\}/);
    assert.match(price, /pointerEvents: "none"/);
    // The dock size Joseph approved stays.
    assert.match(ui, /"h-\[18svh\] max-h-\[11rem\]/);
  });
});

import { BREAKEVEN_LINE, FEE_DEFINITION } from "./price-story-view.ts";

describe("Price defines fee and breakeven", () => {
  it("fee is defined on the case card before the story uses it, and in the terms", () => {
    const price = src("routes/price.tsx");
    assert.match(price, /scenario=\{`\$\{FEE_DEFINITION\} \$\{caseText\.story\}`\}/);
    assert.match(price, /term: "Fee \(premium\)"/);
    assert.match(FEE_DEFINITION, /premium/);
    assert.match(FEE_DEFINITION, /pays up front/);
  });
  it("the breakeven target carries a one-line explanation", () => {
    const price = src("routes/price.tsx");
    assert.match(price, /live\.targetKind === "breakeven"\s*\?\s*`\$\{caseText\.constraintLine\} \$\{BREAKEVEN_LINE\}`/);
    assert.match(BREAKEVEN_LINE, /strike \+ fee for a call/);
    assert.match(BREAKEVEN_LINE, /strike − fee for a put/);
  });
});
