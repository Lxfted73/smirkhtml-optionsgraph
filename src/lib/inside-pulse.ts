/** Duration of the one-shot inside-band pulse, in milliseconds. */
export const INSIDE_PULSE_MS = 400;

export type InsidePulseState = {
  /** Already played the pulse for this stay inside the band. */
  entered: boolean;
  /** True for one INSIDE_PULSE_MS window after first entry. */
  pulse: boolean;
};

/**
 * One-shot pulse when a case first lands inside the band. Plays once on entry,
 * not while you stay inside. A new case, or leaving the band, clears it so the
 * next entry can pulse again. This is the 58738b8 CaseMark rule, also used on
 * the chart dock. Reduced motion is handled in CSS (animation: none).
 */
export function stepInsidePulse(
  prev: InsidePulseState,
  input: { inside: boolean; reset?: boolean },
): InsidePulseState {
  if (input.reset) return { entered: false, pulse: false };
  if (!input.inside) return { entered: false, pulse: false };
  if (!prev.entered) return { entered: true, pulse: true };
  return { entered: true, pulse: prev.pulse };
}

export function endInsidePulse(state: InsidePulseState): InsidePulseState {
  return { ...state, pulse: false };
}
