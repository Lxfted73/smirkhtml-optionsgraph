// Usage: node --experimental-strip-types scripts/validate-cases.mts cases.json
// Exits 1 and prints each problem when a record in the file fails validation.
import { readFileSync } from "node:fs";
import { validateFile } from "../src/lib/case-schema.ts";

const path = process.argv[2];
if (!path) {
  console.error("usage: validate-cases.mts <file.json>");
  process.exit(2);
}
const file = JSON.parse(readFileSync(path, "utf8"));
const problems = validateFile(file);
for (const p of problems) console.log(`${p.index < 0 ? "file" : `cases[${p.index}]`}: ${p.errors.join("; ")}`);
console.log(problems.length ? `${problems.length} record(s) failed` : `${(file.cases ?? []).length} record(s) ok`);
process.exit(problems.length ? 1 : 0);
