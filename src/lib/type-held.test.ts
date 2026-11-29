import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HELD_FORMAT, heldForType, heldLine, standardHeld } from "./type-held.ts";

const read = (f: string) => readFileSync(new URL(`../routes/${f}`, import.meta.url), "utf8");

describe("Type mode held list", () => {
  const all = standardHeld({ spot: 100, ratePct: 4, divPct: 1.5, days: 67, volPct: 20 });
  it("lists name and current value for each held input", () => {
    assert.equal(
      heldLine(all),
      "Held: Spot 100 · Rate 4.00%/yr · Yield 1.50%/yr · Tenor 67d (0.18 yr) · Vol 20.0%",
    );
  });
  it("never lists a typed (answer) lever or a solved value", () => {
    const held = heldForType(all, ["div"], ["vol"]);
    assert.deepEqual(
      held.map((v) => v.key),
      ["spot", "rate", "days"],
    );
    assert.doesNotMatch(heldLine(held), /Yield|Vol/);
  });
  it("is empty when nothing is held", () => {
    assert.equal(heldLine(heldForType(all, ["spot", "rate", "div", "days", "vol"])), "");
  });
  it("formats stay short for 402px", () => {
    assert.equal(HELD_FORMAT.spot(100.4567), "100.46");
    assert.equal(HELD_FORMAT.plain(-0.1234), "-0.123");
    for (const v of all) assert.ok(`${v.label} ${v.value}`.length <= 22, v.key);
  });
  it("every case page with Type mode passes the held list and drops typed keys", () => {
    for (const f of ["index.tsx", "delta.tsx", "price.tsx", "smile.tsx"]) {
      assert.match(read(f), /held=\{heldForType\([\s\S]*?typeFields\.map\(\(f\) => f\.key\)/, f);
    }
    // IV: the solved value is the vol, so it is excluded by key.
    assert.match(read("iv.tsx"), /<HeldList[\s\S]*?\["vol"\]/);
  });
});
