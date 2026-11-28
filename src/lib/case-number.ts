/**
 * The case number is the one thing that names a case, and its leading digit is the level.
 *
 *   10000-19999  L1  "10k"
 *   20000-29999  L2  "20k"
 *   30000-39999  L3  "30k"
 *   40000-49999  L4  "40k"
 *   50000-59999  L5  "50k"
 *
 * The leading digit picks the level. The last four digits are the seed that, with the level,
 * decides every number the generator draws. The same number always gives the same case, so a
 * number can be shared, typed in, or put in a URL as ?case=30421.
 *
 * No imports: the generators, the store and the tests all read this file.
 */

export type CaseLevel = 1 | 2 | 3 | 4 | 5;

export const CASE_LEVELS: CaseLevel[] = [1, 2, 3, 4, 5];
export const CASE_BAND = 10000;
export const CASE_MIN = 10000;
export const CASE_MAX = 59999;

/** A whole number from 10000 to 59999. */
export function isCaseNumber(value: unknown): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= CASE_MIN && value <= CASE_MAX
  );
}

/**
 * The level a case number names. A number outside 10000-59999 (an old four-digit id) reads as the
 * nearest level, so nothing that was saved before this scheme breaks. Typed input goes through
 * parseCaseNumber, which is strict.
 */
export function levelOfCase(caseNumber: number): CaseLevel {
  const lead = Math.floor(caseNumber / CASE_BAND);
  if (lead <= 1) return 1;
  if (lead >= 5) return 5;
  return lead as CaseLevel;
}

/** The last four digits: the part that seeds the draw inside a level. */
export function seedOfCase(caseNumber: number): number {
  return ((caseNumber % CASE_BAND) + CASE_BAND) % CASE_BAND;
}

/** A new case number inside a level's band. */
export function rollCaseNumber(level: CaseLevel, rand: () => number = Math.random): number {
  return level * CASE_BAND + Math.min(CASE_BAND - 1, Math.floor(rand() * CASE_BAND));
}

/** The number for a level and a seed. The inverse of levelOfCase and seedOfCase. */
export function caseNumberOf(level: CaseLevel, seed: number): number {
  return level * CASE_BAND + seedOfCase(seed);
}

/** "10k" to "50k". */
export function bandLabel(level: CaseLevel): string {
  return `${level}0k`;
}

export function bandRange(level: CaseLevel): { min: number; max: number } {
  return { min: level * CASE_BAND, max: level * CASE_BAND + CASE_BAND - 1 };
}

/** "Level 3 · 30k · 30000–39999". */
export function describeCase(caseNumber: number): string {
  const level = levelOfCase(caseNumber);
  const { min, max } = bandRange(level);
  return `Level ${level} · ${bandLabel(level)} · ${min}–${max}`;
}

/** What a person typed, as a case number. Strict: five digits, 10000 to 59999. Otherwise null. */
export function parseCaseNumber(text: string): number | null {
  const trimmed = text.trim().replace(/^#/, "");
  if (!/^\d{5}$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return isCaseNumber(value) ? value : null;
}

/** The ?case= value from a search string, or null when it is missing or not a case number. */
export function caseFromSearch(search: string): number | null {
  const raw = new URLSearchParams(search).get("case");
  return raw == null ? null : parseCaseNumber(raw);
}

/** The search string with ?case= set. Other parameters are kept. */
export function searchWithCase(search: string, caseNumber: number): string {
  const params = new URLSearchParams(search);
  params.set("case", String(caseNumber));
  return `?${params.toString()}`;
}
