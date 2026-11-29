import { deltaTargetName, deltaTargetSigned, type DeltaTarget } from "./delta-target.ts";
/** Type-mode method steps. Known held inputs may be filled in; the solved answer is never printed. */
export type TypeStep = { title: string; body: string };

function money(value: number): string {
  return value.toFixed(2);
}

export function forwardTypeSteps(held: {
  spot: number;
  days?: number;
  ratePct?: number;
  divPct?: number;
  free: string[];
}): TypeStep[] {
  const known = [
    `S = ${money(held.spot)}`,
    held.days != null ? `T = ${held.days}/365` : null,
    held.ratePct != null ? `r = ${held.ratePct}%` : null,
    held.divPct != null ? `q = ${held.divPct}%` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return [
    {
      title: "1. Write the forward",
      body: `The formula is F = S·exp((r−q)T), with T in years (days ÷ 365). On this case, ${known}. The free inputs you choose are ${held.free.join(", ")}.`,
    },
    {
      title: "2. Form the carry",
      body: "Carry is r − q. A higher rate raises the forward. A higher dividend yield lowers it. More days give that difference more time to work.",
    },
    {
      title: "3. Compute F",
      body: "Plug your trial days, rate, and yield into the formula with the held spot. Do the arithmetic yourself; the value is not filled in here.",
    },
    {
      title: "4. Compare to the band",
      body: "If your F sits below the band, raise carry (higher r, lower q) or add days when carry is positive. If it sits above, do the opposite. Repeat until F is inside. The target F is not shown.",
    },
  ];
}

export function priceTypeSteps(held: {
  spot: number;
  days?: number;
  ratePct?: number;
  divPct?: number;
  free: string[];
}): TypeStep[] {
  const known = [
    `S = ${money(held.spot)}`,
    held.days != null ? `T = ${held.days}/365` : null,
    held.ratePct != null ? `r = ${held.ratePct}%` : null,
    held.divPct != null ? `q = ${held.divPct}%` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return [
    {
      title: "1. Form the forward",
      body: `First compute F = S·exp((r−q)T). On this case, ${known}. Then the at-the-money strike is K = F.`,
    },
    {
      title: "2. Pick a trial vol",
      body: `The free inputs are ${held.free.join(", ")}. For an at-the-money call a rough start is C ≈ 0.4·F·σ·√T·exp(−rT), rearranged to σ ≈ C / (0.4·F·√T·exp(−rT)) when the market price is the band’s middle. Do not fill the number in here.`,
    },
    {
      title: "3. Compute the Black-76 call",
      body: "C = exp(−rT)·[F·N(d1) − K·N(d2)], with d1 = [ln(F/K) + ½σ²T] / (σ√T) and d2 = d1 − σ√T. At the money, ln(F/K) is zero.",
    },
    {
      title: "4. Compare to the band",
      body: "If the model call is below the band, raise vol (or add time). If it is above, lower vol. Repeat until the call sits in the band. The true vol is not shown.",
    },
  ];
}

export function deltaTypeSteps(held: {
  days?: number;
  atmPct?: number;
  slope?: number;
  free: string[];
  /** The asked delta, e.g. { side: "call", delta: 0.2 }. Defaults to the 25Δ put. */
  ask?: DeltaTarget;
}): TypeStep[] {
  const ask = held.ask ?? { side: "put", delta: 0.25 };
  const signed = deltaTargetSigned(ask);
  const name = deltaTargetName(ask);
  const known = [
    held.days != null ? `T = ${held.days}/365` : null,
    held.atmPct != null ? `σATM = ${held.atmPct}%` : null,
    held.slope != null ? `α (slope) = ${held.slope}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  const put = ask.side === "put";
  return [
    {
      title: "1. What you are solving for",
      body: `This case asks for the strike K where the ${ask.side}’s forward delta is ${signed} (the ${name}), reported as K/F. Known on this case: ${known || "none held"}. You choose ${held.free.join(", ")}.`,
    },
    {
      title: "2. Vol at a trial strike",
      body: put
        ? "The smile is σ(k) = σATM + α·k + β·k², with k = ln(K/F). A trial K below F has a negative k, so a negative α raises that strike’s vol."
        : "The smile is σ(k) = σATM + α·k + β·k², with k = ln(K/F). A trial K above F has a positive k, so a negative α lowers that strike’s vol.",
    },
    {
      title: `3. Compute ${ask.side} delta`,
      body: put
        ? `Put forward delta is −N(−d1), with d1 = [ln(F/K) + ½σ²T] / (σ√T) at that strike’s own vol. You want this to equal ${signed}.`
        : `Call forward delta is N(d1), with d1 = [ln(F/K) + ½σ²T] / (σ√T) at that strike’s own vol. You want this to equal ${signed}.`,
    },
    {
      title: "4. Adjust and compare to the band",
      body: put
        ? `More vol or more days pushes the ${name} further below the forward (lower K/F); less pulls it in. A more negative α does the same as more vol on the put side. Change a free lever and try again. The target K/F is not shown.`
        : `More vol or more days pushes the ${name} further above the forward (higher K/F); less pulls it in. A more negative α lowers the call side’s vol and pulls it in a little. Change a free lever and try again. The target K/F is not shown.`,
    },
  ];
}

export function smileTypeSteps(held: {
  days?: number;
  atmPct?: number;
  slope?: number;
  convexity?: number;
  free: string[];
}): TypeStep[] {
  const known = [
    held.days != null ? `T = ${held.days}/365` : null,
    held.atmPct != null ? `σATM = ${held.atmPct}%` : null,
    held.slope != null ? `α (slope) = ${held.slope}` : null,
    held.convexity != null ? `β (curvature) = ${held.convexity}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return [
    {
      title: "1. Write the smile",
      body: `The curve is σ(k) = σATM + α·k + β·k², with k = ln(K/F). Known on this case: ${known || "none held"}. You choose ${held.free.join(", ")}.`,
    },
    {
      title: "2. Read the asked points",
      body: "At the money, k = 0, so σ = σATM. The 25Δ put strike sits below F (k < 0) and the 25Δ call above it (k > 0). Risk reversal = put vol − call vol, which mostly follows α. Butterfly = the average of the two wing vols − ATM vol, which mostly follows β. 25Δ put minus ATM = butterfly + half the risk reversal.",
    },
    {
      title: "3. Compare to the bands",
      body: "Move the free knob, re-read, and repeat until every asked row sits in its band. The wing strikes move a little when the curve moves, so check again after each change. The hidden answer is not shown.",
    },
  ];
}
