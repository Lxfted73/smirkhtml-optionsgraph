/**
 * When the case chart should light up. Type mode only, after a submitted guess
 * lands in the band. It stays off in slider mode, and it clears when the typed
 * input changes (dirty) or before the first submit.
 */
export function typeChartLit(input: {
  caseOn: boolean;
  typed: boolean;
  hasGuess: boolean;
  dirty: boolean;
  inside: boolean;
}): boolean {
  return Boolean(input.caseOn && input.typed && input.hasGuess && !input.dirty && input.inside);
}
