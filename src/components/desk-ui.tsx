import { useMemo, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { deltaStrikes, discount, forwardPrice, quoteAt, smileVol } from "@/lib/black76";
import { useDeskStore } from "@/lib/desk-store";

const PRESETS = [
  { id: "flat", name: "Flat", slope: 0, convexity: 0 },
  { id: "smirk", name: "Equity smirk", slope: -0.45, convexity: 0.35 },
  { id: "steep", name: "Steep fear", slope: -0.9, convexity: 0.8 },
  { id: "smile", name: "FX smile", slope: 0, convexity: 3.2 },
] as const;

const NAV = [
  { to: "/", label: "Forward" },
  { to: "/price", label: "Price" },
  { to: "/delta", label: "Delta" },
  { to: "/smile", label: "Smile" },
  { to: "/probe", label: "Probe" },
] as const;

const AXIS = { stroke: "var(--color-muted)", fontSize: 12 };
const GRID = { stroke: "var(--color-line)" };

export function pct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function num(value: number, digits = 2): string {
  return value.toFixed(digits);
}

export function useDeskModel() {
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const days = useDeskStore((s) => s.days);
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const convexity = useDeskStore((s) => s.convexity);
  const probePct = useDeskStore((s) => s.probePct);

  return useMemo(() => {
    const rate = ratePct / 100;
    const dividend = divPct / 100;
    const time = Math.max(days, 1) / 365;
    const atm = atmPct / 100;
    const forward = forwardPrice(spot, rate, dividend, time);
    const df = discount(rate, time);
    const probeStrike = (probePct / 100) * forward;
    const probeK = Math.log(probeStrike / forward);
    const probeVol = smileVol(probeK, atm, slope, convexity);
    const probe = quoteAt(forward, probeStrike, time, rate, dividend, probeVol);
    const parityRight = df * (forward - probeStrike);
    const parityLeft = probe.call - probe.put;
    const marks = deltaStrikes(forward, time, atm, slope, convexity, 0.25);
    const putVol = smileVol(Math.log(marks.putStrike / forward), atm, slope, convexity);
    const callVol = smileVol(Math.log(marks.callStrike / forward), atm, slope, convexity);
    const vol90 = smileVol(Math.log(0.9), atm, slope, convexity);
    const points = [];
    for (let i = 0; i <= 60; i++) {
      const moneyness = 0.7 + (0.6 * i) / 60;
      const strike = moneyness * forward;
      const vol = smileVol(Math.log(moneyness), atm, slope, convexity);
      const quote = quoteAt(forward, strike, time, rate, dividend, vol);
      points.push({
        strike: Number(strike.toFixed(2)),
        iv: Number((vol * 100).toFixed(2)),
        call: Number(quote.call.toFixed(3)),
        put: Number(quote.put.toFixed(3)),
        callDelta: Number(quote.forwardCallDelta.toFixed(4)),
        putDelta: Number(quote.forwardPutDelta.toFixed(4)),
      });
    }
    return {
      spot,
      forward,
      df,
      probeStrike,
      probeK,
      probe,
      parityLeft,
      parityRight,
      marks,
      putVol,
      callVol,
      skew90: vol90 - atm,
      riskReversal: putVol - callVol,
      butterfly: 0.5 * (putVol + callVol) - atm,
      atmCall: quoteAt(forward, forward, time, rate, dividend, atm).call,
      points,
    };
  }, [spot, ratePct, divPct, days, atmPct, slope, convexity, probePct]);
}

export function PageShell({
  kicker,
  title,
  formula,
  children,
}: {
  kicker: string;
  title: string;
  formula: string;
  children: ReactNode;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col px-4 pt-4 pb-8">
      <nav className="sticky top-0 z-10 -mx-4 mb-4 grid grid-cols-5 gap-1 border-b border-line bg-bg px-2 py-2">
        {NAV.map((item) => {
          const active = path === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={
                "flex min-h-11 items-center justify-center rounded-full px-1 text-xs whitespace-nowrap sm:text-sm " +
                (active ? "bg-brass text-bg" : "text-muted")
              }
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <header className="mb-3">
        <p className="text-xs tracking-[0.16em] text-brass uppercase">{kicker}</p>
        <h1 className="font-serif text-3xl text-fg">{title}</h1>
        <p className="mt-1 font-serif text-base text-muted">{formula}</p>
      </header>
      {children}
    </div>
  );
}

export function SliderField({
  label,
  hint,
  reason,
  value,
  min,
  max,
  step,
  display,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  /** Why the case range is what it is. Shown above the hint while the case clips this lever. */
  reason?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  function stepBy(direction: number) {
    if (disabled) return;
    onChange(snap(value + direction * step, min, max, step));
  }
  return (
    <div className={disabled ? "opacity-50" : ""}>
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-fg">{label}</span>
        <span className="font-medium tabular-nums text-brass">{display}</span>
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={disabled}
          onClick={() => stepBy(-1)}
          className="min-h-11 min-w-11 shrink-0 rounded-full border border-line bg-raised text-lg text-fg"
        >
          −
        </button>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={disabled}
          onClick={() => stepBy(1)}
          className="min-h-11 min-w-11 shrink-0 rounded-full border border-line bg-raised text-lg text-fg"
        >
          +
        </button>
      </div>
      {reason ? (
        <p data-testid={`case-reason-${label}`} className="text-sm text-fg">
          {reason}
        </p>
      ) : null}
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
}

function snap(raw: number, min: number, max: number, step: number): number {
  const places = (step.toString().split(".")[1] || "").length;
  const next = min + Math.round((raw - min) / step) * step;
  return Number(Math.min(max, Math.max(min, next)).toFixed(places));
}

export function CaseMark({
  caseId,
  onNew,
  task,
  note,
  rows,
}: {
  caseId: number;
  onNew: () => void;
  task: string;
  note?: string;
  rows: { label: string; yours: number; low: number; high: number; format: (value: number) => string }[];
}) {
  const inside = rows.every((row) => row.yours >= row.low && row.yours <= row.high);
  return (
    <section className="mb-4 rounded-card border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-fg">Case {caseId}</p>
        <button
          type="button"
          onClick={onNew}
          className="min-h-11 rounded-full border border-line bg-raised px-3 text-sm text-fg"
        >
          New case
        </button>
      </div>
      {note ? <p className="mt-3 text-xs tracking-[0.16em] text-brass uppercase">Synthesized</p> : null}
      {note
        ? note.split("\n\n").map((paragraph) => (
            <p key={paragraph.slice(0, 48)} className="mt-3 text-sm text-fg">
              {paragraph}
            </p>
          ))
        : null}
      <p className="mt-3 text-sm text-muted">{task}</p>
      <div className="mt-3 space-y-4">
        {rows.map((row) => {
          const rowInside = row.yours >= row.low && row.yours <= row.high;
          return (
            <div key={row.label}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-muted">{row.label}</span>
                <span className={"font-serif text-2xl tabular-nums " + (rowInside ? "text-brass" : "text-fg")}>
                  {row.format(row.yours)}
                </span>
              </div>
              <p className="text-xs text-muted">
                Band {row.format(row.low)} to {row.format(row.high)}
              </p>
              <BandTrack yours={row.yours} low={row.low} high={row.high} inside={rowInside} />
            </div>
          );
        })}
      </div>
      {inside ? <p className="mt-3 text-sm font-medium text-brass">Inside</p> : null}
    </section>
  );
}

function BandTrack({
  yours,
  low,
  high,
  inside,
}: {
  yours: number;
  low: number;
  high: number;
  inside: boolean;
}) {
  const span = Math.max(high - low, 1e-9);
  const viewLow = low - span;
  const viewHigh = high + span;
  const place = (value: number) => {
    const t = (value - viewLow) / (viewHigh - viewLow);
    return Math.min(1, Math.max(0, t)) * 100;
  };
  const bandLeft = place(low);
  const bandWidth = Math.max(place(high) - bandLeft, 0);
  return (
    <div className="relative mt-2 h-3 rounded-full bg-line" aria-hidden="true">
      <div
        className={"absolute inset-y-0 rounded-full transition-colors duration-200 " + (inside ? "bg-brass" : "bg-raised")}
        style={{ left: `${bandLeft}%`, width: `${bandWidth}%` }}
      />
      <div
        className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-brass"
        style={{ left: `${place(yours)}%` }}
      />
    </div>
  );
}

export function Guide({
  steps,
  terms,
}: {
  steps: string[];
  terms: { term: string; def: string }[];
}) {
  return (
    <section className="mt-8 border-t border-line pt-5">
      <h2 className="font-serif text-xl">How to read this</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-fg">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <h3 className="mt-5 text-xs tracking-[0.16em] text-brass uppercase">Definitions</h3>
      <dl className="mt-3 space-y-3">
        {terms.map((item) => (
          <div key={item.term}>
            <dt className="text-sm text-fg">{item.term}</dt>
            <dd className="text-sm text-muted">{item.def}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ChartFrame({ children }: { children: ReactNode }) {
  return <div className="h-56 w-full">{children}</div>;
}

export function SmileChart() {
  const model = useDeskModel();
  return (
    <ChartFrame>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={model.points} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis dataKey="strike" type="number" domain={["dataMin", "dataMax"]} tick={AXIS} stroke={AXIS.stroke} tickFormatter={(v: number) => v.toFixed(0)} />
          <YAxis tick={AXIS} stroke={AXIS.stroke} width={40} unit="%" />
          <Tooltip content={<ChartTip suffix="%" />} />
          <ReferenceLine x={model.forward} stroke="var(--color-muted)" strokeDasharray="4 4" />
          <ReferenceLine x={model.probeStrike} stroke="var(--color-brass)" />
          <Line type="monotone" dataKey="iv" name="IV" stroke="var(--color-brass)" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function PriceChart() {
  const model = useDeskModel();
  return (
    <ChartFrame>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={model.points} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis dataKey="strike" type="number" domain={["dataMin", "dataMax"]} tick={AXIS} stroke={AXIS.stroke} tickFormatter={(v: number) => v.toFixed(0)} />
          <YAxis tick={AXIS} stroke={AXIS.stroke} width={40} />
          <Tooltip content={<ChartTip />} />
          <ReferenceLine x={model.probeStrike} stroke="var(--color-brass)" />
          <Line type="monotone" dataKey="call" name="Call" stroke="var(--color-brass)" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="put" name="Put" stroke="var(--color-fg)" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function DeltaChart() {
  const model = useDeskModel();
  return (
    <ChartFrame>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={model.points} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis dataKey="strike" type="number" domain={["dataMin", "dataMax"]} tick={AXIS} stroke={AXIS.stroke} tickFormatter={(v: number) => v.toFixed(0)} />
          <YAxis tick={AXIS} stroke={AXIS.stroke} width={40} domain={[-1, 1]} />
          <Tooltip content={<ChartTip digits={3} />} />
          <ReferenceLine y={0.25} stroke="var(--color-line)" />
          <ReferenceLine y={-0.25} stroke="var(--color-line)" />
          <ReferenceLine y={0} stroke="var(--color-muted)" strokeDasharray="3 3" />
          <Line type="monotone" dataKey="callDelta" name="Call Δ" stroke="var(--color-brass)" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="putDelta" name="Put Δ" stroke="var(--color-fg)" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function PresetRow({
  fits,
  blockedReason,
}: {
  /** While the case is on, a preset that falls outside the case range is not offered. */
  fits?: (preset: { slope: number; convexity: number }) => boolean;
  blockedReason?: string;
}) {
  const slope = useDeskStore((s) => s.slope);
  const convexity = useDeskStore((s) => s.convexity);
  const setSmile = useDeskStore((s) => s.setSmile);
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {PRESETS.map((preset) => {
        const active = Math.abs(slope - preset.slope) < 1e-9 && Math.abs(convexity - preset.convexity) < 1e-9;
        const blocked = fits ? !fits(preset) : false;
        return (
          <button
            key={preset.id}
            type="button"
            disabled={blocked}
            title={blocked ? blockedReason : undefined}
            onClick={() => setSmile(preset.slope, preset.convexity)}
            className={
              "min-h-11 rounded-full border px-3 text-sm " +
              (blocked ? "border-line bg-raised text-muted opacity-50" : active ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
            }
          >
            {preset.name}
          </button>
        );
      })}
    </div>
  );
}

function ChartTip({
  active,
  payload,
  label,
  suffix = "",
  digits = 2,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number }>;
  label?: number | string;
  suffix?: string;
  digits?: number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line bg-raised px-3 py-2 text-sm">
      <p className="mb-1 text-muted">K {typeof label === "number" ? label.toFixed(1) : label}</p>
      {payload.map((row) => (
        <p key={row.name} className="tabular-nums text-fg">
          {row.name} {typeof row.value === "number" ? row.value.toFixed(digits) : row.value}
          {suffix}
        </p>
      ))}
    </div>
  );
}

export function HoldSwitch({
  label,
  on,
  locked,
  onToggle,
}: {
  label: string;
  on: boolean;
  locked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={locked}
      onClick={onToggle}
      className="flex min-h-11 items-center justify-between gap-2 rounded-full border border-line bg-surface px-3 text-sm"
    >
      <span className={on ? "text-fg" : "text-muted"}>{label}</span>
      <span className={"relative h-5 w-9 shrink-0 rounded-full " + (on ? "bg-brass" : "bg-line")}>
        <span className={"absolute top-0.5 size-4 rounded-full bg-bg " + (on ? "translate-x-4" : "translate-x-0.5")} />
      </span>
    </button>
  );
}
