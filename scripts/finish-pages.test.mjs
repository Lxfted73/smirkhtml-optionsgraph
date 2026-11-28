import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fixAssetRefs } from "./finish-pages.mjs";

describe("fixAssetRefs", () => {
  it("points a stylesheet link at the file the client build wrote", () => {
    const html = '<link href="/smirkhtml-optionsgraph/assets/styles-Bd12CdMK.css"><script src="/smirkhtml-optionsgraph/assets/index-B5NaQAVy.js">';
    const out = fixAssetRefs(html, ["styles-Cs-Wvb9Y.css", "index-B5NaQAVy.js"]);
    assert.ok(out.includes("assets/styles-Cs-Wvb9Y.css"));
    assert.ok(out.includes("assets/index-B5NaQAVy.js"));
  });
  it("leaves matching references alone", () => {
    const html = '<link href="/x/assets/styles-Cs-Wvb9Y.css">';
    assert.equal(fixAssetRefs(html, ["styles-Cs-Wvb9Y.css"]), html);
  });
  it("fails when it cannot choose one file", () => {
    assert.throws(() => fixAssetRefs('"/assets/styles-AAAAAAAA.css"', ["styles-BBBBBBBB.css", "styles-CCCCCCCC.css"]));
  });
});
