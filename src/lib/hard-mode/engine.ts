import { efficientPath, inside, pathReads } from "./path.ts";
import type { HardAdapter, HardMove, HardRules, HardState } from "./types.ts";

/** Seed offset for hard-mode draws (twist timing). Distinct from 2/101–105/202/302/404/503/606/909/911. */
export const HARD_OFFSET = 707;

/** A committed move: one lever, from first touch until it has been still for this long (or another lever moves). */
export const MOVE_SETTLE_MS = 700;

/** Time decay: one day off the time lever this often while the run is live (≈ 5 days a minute). */
export const DECAY_EVERY_MS = 12000;
/** Decay never takes time below this share of the start tenor, nor below the lever's minimum. */
export const DECAY_FLOOR_SHARE = 0.6;

/** Spare moves on top of the shortest path (the budget's slack). */
export const HARD_SLACK = 2;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Per-level rules. Hard mode exists only at L4 and L5; time decay only at L5 with a free time lever. */
export function hardRules(adapter: HardAdapter): HardRules {
  const hasTime = adapter.timeKey != null && adapter.levers.some((l) => l.key === adapter.timeKey);
  return { slack: HARD_SLACK, decay: adapter.level === 5 && hasTime, twist: adapter.levers.length >= 2 };
}

export type DecayPlan = { key: string; floor: number; everyMs: number };

export type HardPlan = {
  rules: HardRules;
  /** Efficient path from the start, and its length. */
  path: HardMove[];
  efficient: number;
  budget: number;
  /** The committed move after which the twist first tries to fire (1 or 2). */
  twistAt: number;
  decay: DecayPlan | null;
};

function decayFloor(adapter: HardAdapter): number | null {
  const key = adapter.timeKey;
  const lever = adapter.levers.find((l) => l.key === key);
  if (!key || !lever) return null;
  return Math.max(lever.min, Math.ceil(adapter.start[key]! * DECAY_FLOOR_SHARE));
}

/** Tenors the decay can leave at the start position, sampled (floor, every 5th day, start). */
/** Tenors the clock can still reach from `now`: the floor, every 5th day, and now. */
export function decayTenors(now: number, floor: number): number[] {
  const out = new Set<number>([floor, now]);
  for (let d = floor; d < now; d += 5) out.add(d);
  return [...out].sort((a, b) => a - b);
}

export function decaySamples(adapter: HardAdapter, floor: number): number[] {
  const start = adapter.start[adapter.timeKey!]!;
  const out = new Set<number>([floor, start]);
  for (let d = floor; d < start; d += 5) out.add(d);
  return [...out].sort((a, b) => a - b);
}

/**
 * Plan a run. Budget = efficient moves + slack, and with time decay at least one more than the efficient
 * path from the start at any decayed tenor, so the clock alone can never make the case unwinnable.
 * Returns null when no path lands within three moves (the page should not offer hard mode then).
 */
export function planRun(adapter: HardAdapter): HardPlan | null {
  const rules = hardRules(adapter);
  const path = efficientPath(adapter, adapter.start);
  if (!path) return null;
  let budget = path.length + rules.slack;
  let decay: DecayPlan | null = null;
  if (rules.decay) {
    const floor = decayFloor(adapter)!;
    let worst = path.length;
    for (const d of decaySamples(adapter, floor)) {
      const p = efficientPath(adapter, { ...adapter.start, [adapter.timeKey!]: d });
      if (!p) return null;
      worst = Math.max(worst, p.length);
    }
    budget = Math.max(budget, worst + rules.slack) + 1;
    decay = { key: adapter.timeKey!, floor, everyMs: DECAY_EVERY_MS };
  }
  const twistAt = 1 + Math.floor(rng(adapter.caseId * 1000 + HARD_OFFSET)() * 2);
  return { rules, path, efficient: path.length, budget, twistAt, decay };
}

export type HardStatus = "running" | "solved" | "failed";

export type HardRun = {
  status: HardStatus;
  used: number;
  /** The learner's committed states, starting with the start. */
  trail: { key: string | null; state: HardState; read: number }[];
  /** Levers the twist locked (at most one). */
  locked: string[];
  twist: { key: string; line: string; atMove: number } | null;
  /** Days the clock has taken off (time decay). */
  decayed: number;
};

export function startRun(adapter: HardAdapter): HardRun {
  return {
    status: inside(adapter, adapter.start) ? "solved" : "running",
    used: 0,
    trail: [{ key: null, state: { ...adapter.start }, read: adapter.read(adapter.start) }],
    locked: [],
    twist: null,
    decayed: 0,
  };
}

/**
 * The learner committed a move on `key`, landing at `state`. Counts it, checks the band, fails the run
 * when the budget is spent, and otherwise may fire the twist: lock the lever just used, but only when the
 * case can still be landed from here with the other free levers, leaving at least one spare move.
 */
export function commitMove(
  adapter: HardAdapter,
  plan: HardPlan,
  run: HardRun,
  key: string,
  state: HardState,
): HardRun {
  if (run.status !== "running" || run.locked.includes(key)) return run;
  const used = run.used + 1;
  const trail = [...run.trail, { key, state: { ...state }, read: adapter.read(state) }];
  if (inside(adapter, state)) return { ...run, used, trail, status: "solved" };
  if (used >= plan.budget) return { ...run, used, trail, status: "failed" };
  let next: HardRun = { ...run, used, trail };
  const clockLever = plan.decay?.key === key;
  if (plan.rules.twist && !run.twist && used >= plan.twistAt && !clockLever) {
    const left = plan.budget - used;
    const after = efficientPath(adapter, state, [...run.locked, key]);
    // With the clock running, the locked case must also stay landable at every tenor the clock can still reach.
    const clockOk =
      !after || !plan.decay
        ? true
        : decayTenors(state[plan.decay.key]!, plan.decay.floor).every((d) => {
            const p = efficientPath(adapter, { ...state, [plan.decay!.key]: d }, [
              ...run.locked,
              key,
            ]);
            return p !== null && p.length <= left - 1;
          });
    if (after && after.length > 0 && after.length <= left - 1 && clockOk) {
      const value = adapter.formatLever(key, state[key]!);
      next = {
        ...next,
        locked: [...run.locked, key],
        twist: { key, line: adapter.twistLine(key, value), atMove: used },
      };
    }
  }
  return next;
}

/** One clock tick: the time lever loses a day unless it is at the floor. Returns the new state, or null. */
export function decayTick(
  adapter: HardAdapter,
  plan: HardPlan,
  run: HardRun,
  state: HardState,
): { run: HardRun; state: HardState } | null {
  if (run.status !== "running" || !plan.decay) return null;
  const key = plan.decay.key;
  const lever = adapter.levers.find((l) => l.key === key);
  const cur = state[key]!;
  if (!lever || cur - lever.step < plan.decay.floor - 1e-9) return null;
  const nextState = { ...state, [key]: Number((cur - lever.step).toFixed(6)) };
  const solved = inside(adapter, nextState);
  return {
    run: { ...run, decayed: run.decayed + lever.step, status: solved ? "solved" : run.status },
    state: nextState,
  };
}

/** Ghost run: reads along the efficient path and along the learner's trail, for the run chart. */
export function ghostRun(adapter: HardAdapter, plan: HardPlan, run: HardRun) {
  return {
    ghost: pathReads(adapter, adapter.start, plan.path),
    yours: run.trail.map((t) => t.read),
    band: adapter.band(adapter.start),
  };
}
