// Usage: node --experimental-strip-types scripts/make-cases.mts <page> <level 1-5> <count> [firstSeed=0]
// Writes a smirk-cases/1 file of synthetic cases to stdout. Case numbers are level*10000 + seed.
import { SCHEMA_ID, syntheticRecord, validateFile, CASE_PAGES, type CasePageId } from "../src/lib/case-schema.ts";

const [page, levelText, countText, firstText] = process.argv.slice(2);
const level = Number(levelText);
const count = Number(countText);
const first = Number(firstText ?? 0);
if (!CASE_PAGES.includes(page as CasePageId) || ![1, 2, 3, 4, 5].includes(level) || !(count > 0) || !(first >= 0 && first + count <= 10000)) {
  console.error(`usage: make-cases.mts <${CASE_PAGES.join("|")}> <1-5> <count> [firstSeed]   (seeds run 0-9999)`);
  process.exit(2);
}
const cases = Array.from({ length: count }, (_, i) => syntheticRecord(page as CasePageId, level * 10000 + first + i));
const file = { schema: SCHEMA_ID, cases };
const problems = validateFile(file);
if (problems.length) {
  console.error(JSON.stringify(problems, null, 2));
  process.exit(1);
}
console.log(JSON.stringify(file, null, 2));
