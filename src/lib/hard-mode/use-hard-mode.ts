import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MOVE_SETTLE_MS,
  commitMove,
  decayTick,
  ghostRun,
  planRun,
  startRun,
  type HardPlan,
  type HardRun,
} from "./engine.ts";
import type { HardAdapter, HardState } from "./types.ts";

export type HardMode = {
  /** Plan for this case (null while off, or when no path lands: then the toggle is hidden). */
  plan: HardPlan | null;
  run: HardRun | null;
  /** True when the page must disable this lever (twist lock, or the run is over). */
  lockedLever: (key: string) => boolean;
  retry: () => void;
  ghost: ReturnType<typeof ghostRun> | null;
  /** Time left on the clock lever, and its floor, when time decay is on. */
  clock: { key: string; value: number; floor: number; everyMs: number } | null;
  /** A move is being made right now (between first touch and settle). */
  pendingKey: string | null;
};

/**
 * Runs hard mode on a page. Page-agnostic: the page passes its adapter, the live lever values (same keys
 * as the adapter), and `apply` to write lever values back. A “move” is one lever changed and then left
 * alone for MOVE_SETTLE_MS (a drag, a run of −/+ taps or arrow keys all count once); touching another
 * lever commits the pending one first. Clock ticks and retries never count. Paused in Type mode.
 */
export function useHardMode({
  adapter,
  enabled,
  paused,
  values,
  apply,
}: {
  adapter: HardAdapter | null;
  enabled: boolean;
  paused: boolean;
  values: HardState;
  apply: (state: HardState) => void;
}): HardMode {
  const on = enabled && adapter != null;
  const plan = useMemo(() => (on && adapter ? planRun(adapter) : null), [on, adapter]);
  const [run, setRun] = useState<HardRun | null>(null);
  const runRef = useRef<HardRun | null>(null);
  runRef.current = run;
  const seen = useRef<HardState>({});
  const pending = useRef<{ key: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const applyRef = useRef(apply);
  applyRef.current = apply;

  const begin = useCallback(() => {
    if (!adapter || !plan) return;
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
    setPendingKey(null);
    seen.current = { ...adapter.start };
    applyRef.current({ ...adapter.start });
    setRun(startRun(adapter));
  }, [adapter, plan]);

  // Start (or restart) a run whenever hard mode turns on or the case changes.
  useEffect(() => {
    if (plan) begin();
    else setRun(null);
    return () => {
      if (pending.current) clearTimeout(pending.current.timer);
      pending.current = null;
    };
  }, [plan, begin]);

  const commit = useCallback(
    (key: string) => {
      if (!adapter || !plan) return;
      pending.current = null;
      setPendingKey(null);
      const state = { ...seen.current, ...pick(valuesRef.current, adapter) };
      seen.current = state;
      setRun((r) => (r ? commitMove(adapter, plan, r, key, state) : r));
    },
    [adapter, plan],
  );

  // Watch lever values: a change that hard mode did not make starts or extends a move.
  useEffect(() => {
    if (!adapter || !plan || !runRef.current || paused) return;
    if (runRef.current.status !== "running") return;
    for (const lever of adapter.levers) {
      const v = values[lever.key];
      if (v == null || Math.abs(v - (seen.current[lever.key] ?? v)) < 1e-9) continue;
      if (pending.current && pending.current.key !== lever.key) {
        clearTimeout(pending.current.timer);
        const prev = pending.current.key;
        // Commit the other lever's move at its own value, then start this one.
        seen.current = { ...seen.current, [lever.key]: seen.current[lever.key]! };
        commitOther(prev);
      }
      if (pending.current?.key === lever.key) clearTimeout(pending.current.timer);
      const timer = setTimeout(() => commit(lever.key), MOVE_SETTLE_MS);
      pending.current = { key: lever.key, timer };
      setPendingKey(lever.key);
      break;
    }
    function commitOther(prev: string) {
      const state = { ...seen.current, [prev]: valuesRef.current[prev]! };
      seen.current = state;
      pending.current = null;
      setRun((r) => (r && adapter && plan ? commitMove(adapter, plan, r, prev, state) : r));
    }
  }, [values, adapter, plan, paused, commit]);

  // Time decay: one step off the clock lever every DECAY_EVERY_MS, from the first move until the run ends.
  const started = (run?.used ?? 0) > 0 || pendingKey != null;
  useEffect(() => {
    if (!adapter || !plan?.decay || paused || !started || run?.status !== "running") return;
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (pending.current?.key === plan.decay!.key) return;
      const r = runRef.current;
      if (!r) return;
      const state = { ...seen.current, ...pick(valuesRef.current, adapter) };
      const out = decayTick(adapter, plan, r, state);
      if (!out) return;
      seen.current = { ...seen.current, [plan.decay!.key]: out.state[plan.decay!.key]! };
      applyRef.current({ [plan.decay!.key]: out.state[plan.decay!.key]! });
      setRun(out.run);
    }, plan.decay.everyMs);
    return () => clearInterval(id);
  }, [adapter, plan, paused, started, run?.status]);

  const lockedLever = useCallback(
    (key: string) => Boolean(run && (run.status !== "running" || run.locked.includes(key))),
    [run],
  );
  const ghost = useMemo(
    () =>
      adapter && plan && run && run.status !== "running" ? ghostRun(adapter, plan, run) : null,
    [adapter, plan, run],
  );
  const clock =
    plan?.decay && adapter
      ? {
          key: plan.decay.key,
          value: values[plan.decay.key] ?? adapter.start[plan.decay.key]!,
          floor: plan.decay.floor,
          everyMs: plan.decay.everyMs,
        }
      : null;
  return { plan, run, lockedLever, retry: begin, ghost, clock, pendingKey };
}

function pick(values: HardState, adapter: HardAdapter): HardState {
  const out: HardState = {};
  for (const key of Object.keys(adapter.start)) if (values[key] != null) out[key] = values[key]!;
  return out;
}
