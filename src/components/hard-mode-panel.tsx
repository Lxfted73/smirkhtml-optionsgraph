import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import type { HardMode } from "@/lib/hard-mode/use-hard-mode";
import type { HardAdapter } from "@/lib/hard-mode/types";
import {
  HARD_TOGGLE_LINE,
  budgetLabel,
  explainerOpen,
  hardExplainItems,
  rememberExplainer,
  twistMessage,
} from "@/lib/hard-mode/explain";

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** “Hard mode” switch. Shown only at L4/L5 with a case on; the page hides it otherwise. */
export function HardModeToggle({
  on,
  onToggle,
  typed,
}: {
  on: boolean;
  onToggle: () => void;
  typed: boolean;
}) {
  return (
    <div className="mb-2" data-testid="hard-mode">
      <button
        type="button"
        data-testid="hard-mode-toggle"
        aria-pressed={on}
        onClick={onToggle}
        className={
          "min-h-9 w-full rounded-full border px-3 text-sm md:min-h-11 " +
          (on ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
        }
      >
        {on ? "Hard mode on (tap to turn off)" : "Hard mode (optional)"}
      </button>
      <p className="mt-1 text-xs leading-snug text-muted" data-testid="hard-mode-line">
        {HARD_TOGGLE_LINE}
      </p>
      {on && typed ? (
        <p className="mt-1 text-xs text-muted" data-testid="hard-mode-typed-note">
          Hard mode runs in Slide mode. Type mode plays the normal case, and the hard-mode clock is
          paused.
        </p>
      ) : null}
    </div>
  );
}

/** One line for the pinned chart dock: moves used, and the clock when time decay is on. */
export function HardStatusLine({ hard, adapter }: { hard: HardMode; adapter: HardAdapter | null }) {
  const { plan, run, clock } = hard;
  if (!plan || !run) return null;
  const left = plan.budget - run.used;
  return (
    <p
      className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-fg md:text-sm"
      data-testid="hard-status"
    >
      <span className="text-brass">Hard</span>
      <span data-testid="hard-budget" aria-label={budgetLabel(run.used, plan.budget)}>
        {budgetLabel(run.used, plan.budget)}
        <span aria-hidden="true" className="ml-1 tracking-[0.15em]">
          {"●".repeat(Math.min(run.used, plan.budget))}
          {"○".repeat(Math.max(0, left))}
        </span>
      </span>
      {clock ? (
        <span data-testid="hard-clock">
          · Days left {clock.value} (stops at {clock.floor}, −1 every{" "}
          {Math.round(clock.everyMs / 1000)} s)
        </span>
      ) : null}
      {run.twist ? (
        <span data-testid="hard-locked">
          · Locked by story:{" "}
          {adapter?.levers.find((l) => l.key === run.twist!.key)?.label ?? run.twist.key}
        </span>
      ) : null}
    </p>
  );
}

/** Twist event, result, Retry and the ghost run. Sits under the dock, above the levers. */
export function HardPanel({ hard, adapter }: { hard: HardMode; adapter: HardAdapter | null }) {
  const { plan, run, ghost } = hard;
  if (!plan || !run || !adapter) return null;
  return (
    <div
      className="mt-2 rounded-card border border-line bg-surface p-3 text-sm"
      data-testid="hard-panel"
    >
      {run.twist ? (
        <p role="status" className="text-fg" data-testid="hard-twist">
          <span className="text-brass">Story event after move {run.twist.atMove}: </span>
          {twistMessage(adapter, plan, run)}
        </p>
      ) : run.status === "running" ? (
        <p className="text-muted" data-testid="hard-running">
          {budgetLabel(run.used, plan.budget)}. Land the read inside the band; “How hard mode works”
          above has the rules.
        </p>
      ) : null}
      {run.status === "solved" ? (
        <p className="mt-1 text-fg" data-testid="hard-solved">
          Inside in {run.used} {run.used === 1 ? "move" : "moves"}. The faint line below is one
          short path from the same start ({plan.efficient} {plan.efficient === 1 ? "move" : "moves"}
          ); yours is the brass line. No score: compare where each move went.
        </p>
      ) : null}
      {run.status === "failed" ? (
        <p className="mt-1 text-fg" data-testid="hard-failed">
          Out of moves: this run is over, which is fine. That is the point of a budget. Look at the
          faint line for a short path ({plan.efficient} {plan.efficient === 1 ? "move" : "moves"}),
          then retry from the same start.
        </p>
      ) : null}
      {run.status !== "running" ? (
        <button
          type="button"
          data-testid="hard-retry"
          onClick={hard.retry}
          className="mt-2 min-h-9 rounded-full border border-line bg-raised px-4 text-sm text-fg md:min-h-11"
        >
          Retry from the start
        </button>
      ) : null}
      {ghost ? <RunChart ghost={ghost} adapter={adapter} /> : null}
    </div>
  );
}

/** Ghost run: the read after each move, yours (brass) next to a short path (faint, dashed), over the band. */
export function RunChart({
  ghost,
  adapter,
}: {
  ghost: NonNullable<HardMode["ghost"]>;
  adapter: HardAdapter;
}) {
  const reduced = useReducedMotion();
  const n = Math.max(ghost.ghost.length, ghost.yours.length);
  const data = Array.from({ length: n }, (_, i) => ({
    move: i,
    yours: ghost.yours[i],
    ghost: ghost.ghost[i],
  }));
  const all = [...ghost.ghost, ...ghost.yours, ghost.band.low, ghost.band.high].filter(
    Number.isFinite,
  );
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const pad = Math.max((hi - lo) * 0.1, 1e-6);
  return (
    <div className="mt-2" data-testid="hard-ghost">
      <p className="text-xs text-muted">Run replay: the read after each move. Band shaded.</p>
      <div className="h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--color-line, #333)" strokeDasharray="2 4" />
            <XAxis dataKey="move" tick={{ fontSize: 10 }} allowDecimals={false} />
            <YAxis
              domain={[lo - pad, hi + pad]}
              tick={{ fontSize: 10 }}
              tickFormatter={(v: number) => adapter.formatRead(v)}
              width={48}
            />
            <ReferenceArea
              y1={ghost.band.low}
              y2={ghost.band.high}
              fill="var(--color-brass, #c9a227)"
              fillOpacity={0.15}
            />
            <Line
              dataKey="ghost"
              stroke="#ffffff"
              strokeOpacity={0.45}
              strokeDasharray="5 4"
              dot={{ r: 2 }}
              isAnimationActive={!reduced}
              animationDuration={1800}
              connectNulls
            />
            <Line
              dataKey="yours"
              stroke="var(--color-brass, #c9a227)"
              strokeWidth={2}
              dot={{ r: 3 }}
              isAnimationActive={false}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted">
        <span className="text-brass">━ yours</span> ·{" "}
        <span className="opacity-60">┅ a short path</span>
      </p>
    </div>
  );
}

/**
 * “How hard mode works”: a collapsible explainer under the toggle while hard mode is on. Open the first
 * time; the open/closed choice is remembered in localStorage (shared by every hard-mode page).
 */
export function HardExplainer({ hard, adapter }: { hard: HardMode; adapter: HardAdapter | null }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    setOpen(explainerOpen(typeof window === "undefined" ? null : window.localStorage));
  }, []);
  const items = hardExplainItems(hard.plan, adapter);
  return (
    <details
      className="mb-3 rounded-card border border-line bg-surface px-3 py-2 text-sm"
      data-testid="hard-explainer"
      open={open}
      onToggle={(e) => {
        const next = (e.currentTarget as HTMLDetailsElement).open;
        if (next !== open) {
          setOpen(next);
          rememberExplainer(typeof window === "undefined" ? null : window.localStorage, next);
        }
      }}
    >
      <summary className="min-h-9 cursor-pointer py-1 text-brass md:min-h-11">
        How hard mode works
      </summary>
      <ul className="mt-1 space-y-1.5 pb-1">
        {items.map((item) => (
          <li
            key={item.id}
            data-testid={`hard-explain-${item.id}`}
            className="text-xs leading-snug text-muted md:text-sm"
          >
            <span className="font-medium text-fg">{item.title}. </span>
            {item.text}
          </li>
        ))}
      </ul>
    </details>
  );
}
