import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { priceCase, priceInputs } from "./cases.ts";
import {
  PRICE_SCENARIO_OFFSET,
  PRICE_SCENARIOS,
  eligibleScenarios,
  priceCaseScenario,
  scenarioFits,
  tonesOf,
} from "./price-case-scenarios.ts";

const LEVELS = [1, 2, 3, 4, 5] as const;

describe("price case scenarios", () => {
  it("has a pool of about twenty short lines", () => {
    assert.ok(PRICE_SCENARIOS.length >= 18 && PRICE_SCENARIOS.length <= 24, String(PRICE_SCENARIOS.length));
    const lines = new Set(PRICE_SCENARIOS.map((s) => s.line));
    assert.equal(lines.size, PRICE_SCENARIOS.length, "unique lines");
    for (const s of PRICE_SCENARIOS) {
      assert.ok(s.line.length <= 40, s.line);
      assert.ok(!s.line.includes("."), s.line);
    }
  });

  it("gives every case a line that fits its vol/days/rate/div buckets", () => {
    for (const level of LEVELS) {
      for (let seed = 0; seed < 10000; seed++) {
        const caseId = level * 10000 + seed;
        const line = priceCaseScenario(caseId);
        const tones = tonesOf(priceInputs(caseId));
        const match = PRICE_SCENARIOS.find((s) => s.line === line);
        assert.ok(match, `${caseId}: unknown line ${line}`);
        assert.ok(scenarioFits(match!, tones), `${caseId}: "${line}" vs ${JSON.stringify(tones)}`);
      }
    }
  });

  it("is deterministic and does not move the case target", () => {
    const a = priceCase(10842);
    const first = priceCaseScenario(10842);
    const b = priceCase(10842);
    const second = priceCaseScenario(10842);
    assert.equal(first, second);
    assert.equal(a.target, b.target);
    assert.equal(a.low, b.low);
    assert.notEqual(PRICE_SCENARIO_OFFSET, 2);
    assert.notEqual(PRICE_SCENARIO_OFFSET, 102);
  });

  it("high vol maps to an event-style line and long days to a LEAP line", () => {
    let sawEvent = false;
    let sawLeap = false;
    for (let seed = 0; seed < 10000; seed++) {
      const caseId = 50000 + seed;
      const tones = tonesOf(priceInputs(caseId));
      const line = priceCaseScenario(caseId);
      if (tones.vol === "event") {
        sawEvent = true;
        const allowed = eligibleScenarios(tones).map((s) => s.line);
        assert.ok(allowed.includes(line), `${caseId}: ${line} not in ${allowed.join(" | ")}`);
        assert.ok(
          allowed.every((item) => PRICE_SCENARIOS.find((s) => s.line === item)!.vol.includes("event")),
        );
      }
      if (tones.days === "leap") {
        sawLeap = true;
        assert.match(line, /LEAP/);
      }
    }
    assert.ok(sawEvent && sawLeap, "level 5 should draw event and LEAP cases");
  });
});
