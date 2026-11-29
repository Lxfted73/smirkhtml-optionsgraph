/**
 * Plain-words explainer for hard mode, shared by every page that wires the template.
 * Every number comes from the engine constants or the live plan, never typed into the text.
 */
import {
  DECAY_EVERY_MS,
  DECAY_FLOOR_SHARE,
  HARD_SLACK,
  MOVE_SETTLE_MS,
  type HardPlan,
  type HardRun,
} from "./engine.ts";
import type { HardAdapter } from "./types.ts";

/** One line next to the toggle (shown at L4/L5 with a case on). */
export const HARD_TOGGLE_LINE =
  "Optional challenge: land this case in a limited number of moves, with a story twist (and a clock at level 5). Off by default; turn it off any time to play the normal case.";

const seconds = (ms: number) => {
  const s = ms / 1000;
  return Number.isInteger(s) ? String(s) : s.toFixed(1);
};
const pct = (share: number) => `${Math.round(share * 100)}%`;
const moves = (n: number) => `${n} ${n === 1 ? "move" : "moves"}`;

export type ExplainItem = {
  id: "budget" | "twist" | "clock" | "slide" | "ghost";
  title: string;
  text: string;
};

/**
 * The “How hard mode works” items. With a plan, the budget and twist lines use this case's numbers;
 * the clock item appears only when this case has time decay (L5 with days free).
 */
export function hardExplainItems(
  plan: HardPlan | null,
  adapter: HardAdapter | null,
): ExplainItem[] {
  const extra = plan ? plan.budget - plan.efficient - HARD_SLACK : 0;
  const budget = plan
    ? `This case gives you ${moves(plan.budget)}: the shortest path we found takes ${moves(plan.efficient)}, plus ${HARD_SLACK} spare${extra > 0 ? `, plus ${extra} more because the clock can make the case need extra moves` : ""}.`
    : `You get the shortest path's moves plus ${HARD_SLACK} spare.`;
  const items: ExplainItem[] = [
    {
      id: "budget",
      title: "Move budget",
      text: `A move is one lever: drag or tap it, then leave it for ${seconds(MOVE_SETTLE_MS)} s (or touch a different lever). Several taps on the same lever in a row count once. ${budget} Land the read inside the band before the moves run out. If they run out, the run ends; nothing is lost, and Retry starts again from the same numbers.`,
    },
    {
      id: "twist",
      title: "Twist",
      text: `After move ${plan ? plan.twistAt : "1 or 2"}, a story event may lock the lever you just used (for example, risk fixes the vol you may quote). It only happens when the case can still be landed with your other free levers inside the moves you have left, so it never makes the case impossible. It never locks the time lever.`,
    },
  ];
  if (plan?.decay) {
    const lever = adapter?.levers.find((l) => l.key === plan.decay!.key);
    const step = lever?.step ?? 1;
    items.push({
      id: "clock",
      title: "Clock (level 5)",
      text: `From your first move, days to expiry drop by ${step} ${step === 1 ? "day" : "days"} every ${seconds(plan.decay.everyMs)} s. The clock stops at ${plan.decay.floor} days (${pct(DECAY_FLOOR_SHARE)} of the start), never zero, and pauses in Type mode, while the tab is hidden, and while you are dragging the days lever. The budget already allows for it.`,
    });
  } else if (!plan) {
    items.push({
      id: "clock",
      title: "Clock (level 5)",
      text: `At level 5, when days is a free lever, days to expiry drop every ${seconds(DECAY_EVERY_MS)} s from your first move, stop at ${pct(DECAY_FLOOR_SHARE)} of the start, and pause in Type mode or a hidden tab.`,
    });
  }
  items.push(
    {
      id: "slide",
      title: "Slide mode only",
      text: "Hard mode counts slider moves. Type mode plays the normal case, and the clock waits.",
    },
    {
      id: "ghost",
      title: "Ghost run",
      text: "After you land it or run out, a small chart replays the read after each of your moves (brass) next to one short path from the same start (faint dashed). There is no score.",
    },
  );
  return items;
}

/** Self-explanatory counter for the dock. */
export function budgetLabel(used: number, budget: number): string {
  return `Moves left ${Math.max(0, budget - used)} of ${budget}`;
}

/** The twist message: what happened, which lever, why, and that the case is still winnable. */
export function twistMessage(adapter: HardAdapter, plan: HardPlan, run: HardRun): string | null {
  if (!run.twist) return null;
  const label = adapter.levers.find((l) => l.key === run.twist!.key)?.label ?? run.twist.key;
  const left = plan.budget - run.used;
  return `${run.twist.line} Why: the story fixed ${label}, the lever you just used, so it is now locked. You still have ${moves(left)}, and the case can still be landed with your other free levers.`;
}

/** localStorage key for the explainer's open/closed state (shared by every hard-mode page). */
export const EXPLAINER_STORAGE_KEY = "hard-mode-explainer-collapsed";

type Store = Pick<Storage, "getItem" | "setItem">;

/** Open by default the first time; afterwards whatever the learner left it as. */
export function explainerOpen(store: Store | null | undefined): boolean {
  try {
    return store?.getItem(EXPLAINER_STORAGE_KEY) !== "1";
  } catch {
    return true;
  }
}

export function rememberExplainer(store: Store | null | undefined, open: boolean): void {
  try {
    store?.setItem(EXPLAINER_STORAGE_KEY, open ? "0" : "1");
  } catch {
    /* private mode: just don't remember */
  }
}
