import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { missToBand, modeFromSearch, searchWithMode, typeOutputMessage } from "./type-mode.ts";

describe("shared Type mode", () => {
  it("reads and writes ?mode=type without dropping ?case=", () => {
    assert.equal(modeFromSearch("?case=10000&mode=type"), "type");
    assert.equal(modeFromSearch("?case=10000"), "slide");
    assert.equal(searchWithMode("?case=10000", "type"), "?case=10000&mode=type");
    assert.equal(searchWithMode("?case=10000&mode=type", "slide"), "?case=10000");
  });

  it("L1 and L2 give only a direction and a bucket, with no numbers", () => {
    const tone = { level: 1, caseOn: true };
    const opts = { unit: "", digits: 2, aLot: 2, aBit: 0.5 };
    assert.equal(typeOutputMessage(-3, false, tone, opts), "Too low — a lot");
    assert.equal(typeOutputMessage(-1, false, tone, opts), "Too low — a bit");
    assert.equal(typeOutputMessage(-0.2, false, tone, opts), "Too low — very close");
    assert.equal(typeOutputMessage(0, true, tone, opts), "Inside.");
    assert.doesNotMatch(typeOutputMessage(-3, false, tone, opts), /\d/);
  });

  it("L3 and up, and free practice, keep the exact signed miss", () => {
    const opts = { unit: "", digits: 2, aLot: 2, aBit: 0.5 };
    assert.equal(typeOutputMessage(-1.24, false, { level: 3, caseOn: true }, opts), "Too low by 1.24");
    assert.equal(typeOutputMessage(-1.24, false, { level: 1, caseOn: false }, opts), "Too low by 1.24");
  });

  it("missToBand is signed from the nearer edge", () => {
    assert.deepEqual(missToBand(9, 10, 12), { miss: -1, inside: false });
    assert.deepEqual(missToBand(13, 10, 12), { miss: 1, inside: false });
    assert.deepEqual(missToBand(11, 10, 12), { miss: 0, inside: true });
  });
});
