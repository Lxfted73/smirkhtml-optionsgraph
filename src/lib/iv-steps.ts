/**
 * Type-mode "Show steps": the method for solving C_model(σ) = C_mkt on this case.
 * Lists the known inputs and the formulas. Never prints σ or any number that
 * would give σ away (no evaluated first guess, no d1/d2/C_model at a trial vol).
 */
export type IvStepInputs = {
  forward: number;
  strike: number;
  days: number;
  ratePct: number;
  market: number;
};

export type IvStep = { title: string; body: string };

function money(value: number): string {
  return value.toFixed(2);
}

/** Known inputs for this case, formatted for the step panel. */
export function ivStepGivens(inputs: IvStepInputs): string {
  const { forward, strike, days, ratePct, market } = inputs;
  return `On this case, F = ${money(forward)}, K = ${money(strike)}, T = ${days}/365, r = ${ratePct}%, C_mkt = ${money(market)}.`;
}

export function ivSolveSteps(inputs: IvStepInputs): IvStep[] {
  const givens = ivStepGivens(inputs);
  const nearAtm = Math.abs(inputs.strike - inputs.forward) / inputs.forward < 0.02;
  const shortcutNote = nearAtm
    ? "This call is near the money, so the shortcut is a reasonable first guess. Do the arithmetic yourself; the value is not filled in here."
    : "This call is off the money, so treat the shortcut only as a rough start. You will correct it in the later steps. Do the arithmetic yourself; the value is not filled in here.";
  return [
    {
      title: "1. Pick a starting σ",
      body: `${givens} A common ATM shortcut is C_mkt ≈ 0.4·F·σ·√T·exp(−rT), which rearranges to σ ≈ C_mkt / (0.4·F·√T·exp(−rT)). ${shortcutNote}`,
    },
    {
      title: "2. Compute d1 and d2",
      body: "With your trial σ, compute d1 = [ln(F/K) + ½σ²T] / (σ√T) and d2 = d1 − σ√T. Leave σ as the trial value; do not look up a finished answer.",
    },
    {
      title: "3. Compute C_model",
      body: "The Black-76 model price is C_model = exp(−rT)·[F·N(d1) − K·N(d2)], where N(·) is the standard normal cumulative distribution. Plug in the d1 and d2 from step 2.",
    },
    {
      title: "4. Compare to C_mkt",
      body: "Look at C_model − C_mkt. If the model is below the market, your trial σ is too low. If the model is above the market, your trial σ is too high.",
    },
    {
      title: "5. Adjust σ and repeat",
      body: "Raise σ when the model is too low, lower it when the model is too high, and go back to step 2 until C_model equals C_mkt (or sits in the case band). You can bisect a low and high guess, or take a Newton step σ_new = σ_old − (C_model − C_mkt) / ν, where the Black-76 vega is ν = exp(−rT)·F·φ(d1)·√T and φ is the standard normal density. There is no closed form for σ; this loop is the solution.",
    },
  ];
}

/** Flattened panel text, for tests that check nothing in it reveals σ. */
export function ivSolveStepsText(inputs: IvStepInputs): string {
  const steps = ivSolveSteps(inputs);
  return `${ivStepGivens(inputs)}\n` + steps.map((s) => `${s.title}\n${s.body}`).join("\n");
}

/** ATM Brenner–Subrahmanyam-style first guess, used only in tests to prove we do not print it. */
export function ivAtmShortcutVol(inputs: IvStepInputs): number {
  const time = inputs.days / 365;
  const df = Math.exp(-(inputs.ratePct / 100) * time);
  return inputs.market / (0.4 * inputs.forward * Math.sqrt(time) * df);
}
