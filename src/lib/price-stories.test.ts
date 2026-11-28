import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PRICE_CASE, type PriceLevelId } from "./case-ranges.ts";
import { rangeWhy, type LeverName, type Tale } from "./price-stories.ts";

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];
const LEVERS: LeverName[] = ["spot", "vol", "days", "rate", "div"];
const TALES: Tale[] = ["mill", "stock"];

describe("rangeWhy", () => {
  it("speaks only for free levers and names the exact case bounds", () => {
    for (const level of LEVELS) {
      for (const lever of LEVERS) {
        for (const tale of TALES) {
          const text = rangeWhy(tale, level, lever);
          const range = PRICE_CASE[level][lever];
          if (!range) {
            assert.equal(text, "", `${level} ${lever} is held`);
            continue;
          }
          assert.ok(text.includes(String(range.min)), `${level} ${lever} ${tale} has ${range.min}: ${text}`);
          assert.ok(text.includes(String(range.max)), `${level} ${lever} ${tale} has ${range.max}: ${text}`);
          const sentences = text.split(/(?<=\.)\s+/).length;
          assert.ok(sentences <= 3, `${level} ${lever} ${tale} is ${sentences} sentences`);
        }
      }
    }
  });

  it("matches the spec examples for the mill", () => {
    assert.equal(
      rangeWhy("mill", 1, "vol"),
      "15% pretends corn barely moves. 40% is a drought or a war. This case is a normal month, so the fee is priced between those.",
    );
    assert.equal(
      rangeWhy("mill", 2, "spot"),
      "The mill can see the cash market. Corn is not 20 and it is not 400. The quote stays between 70 and 150.",
    );
    assert.equal(
      rangeWhy("mill", 3, "days"),
      "The feed was not promised for tomorrow and not for a year. The call covers the weeks the mill is actually uncovered, 10 to 120 days.",
    );
    assert.equal(
      rangeWhy("mill", 4, "rate"),
      "Borrowing is a normal rate, not 10%. This quote stays between 0 and 6.",
    );
  });

  it("does not teach the wrong move", () => {
    for (const level of LEVELS) {
      for (const tale of TALES) {
        const spot = rangeWhy(tale, level, "spot");
        assert.ok(!/in the money|old call|went up|rallied/i.test(spot), spot);
        const rate = rangeWhy(tale, level, "rate");
        assert.ok(!/(higher|raise|bigger|larger|more expensive)/i.test(rate), rate);
      }
    }
  });
});
