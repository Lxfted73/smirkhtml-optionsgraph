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

/**
 * Sustained inside-band glow. While the answer stays in the band the CaseMark and the chart
 * dock "breathe": one slow cycle every INSIDE_BREATHE_MS, soft brass to warm white. That is
 * 0.2 Hz, far below the 3–30 Hz photosensitive range; there is no flashing and no sound.
 * Reduced motion shows a static glow (CSS). Type mode's chart-lit uses the same breathing.
 */
export const INSIDE_BREATHE_MS = 5000;

/** Highest flash rate any inside cue may run at, in Hz (well under the 3 Hz guideline). */
export const INSIDE_MAX_HZ = 1000 / INSIDE_BREATHE_MS;

/** Glow fade-in when a case lands inside the band (styles.css `.inside-glow-host::after`). */
export const INSIDE_FADE_IN_MS = 400;
/** Glow fade-out after leaving the band: slow ease-out, so it never vanishes at once. */
export const INSIDE_FADE_OUT_MS = 1800;
/** Under reduced motion both fades are this short (static glow, no breathing). */
export const INSIDE_FADE_REDUCED_MS = 150;

/**
 * Classes for a case surface. Always includes `inside-glow-host` (the fading ::after overlay; the
 * host must be positioned). `lit` (Type mode, a submitted answer inside) takes the chart-lit
 * look, which breathes the same way. `pulse` adds the one-shot entry pulse on top.
 */
export function insideGlowClass(input: { inside: boolean; pulse?: boolean; lit?: boolean }): string {
  const classes: string[] = ["inside-glow-host"];
  if (input.lit) classes.push("chart-lit");
  else if (input.inside) classes.push("inside-breathe");
  if (input.pulse) classes.push("inside-enter");
  return classes.join(" ");
}
