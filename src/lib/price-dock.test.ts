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
