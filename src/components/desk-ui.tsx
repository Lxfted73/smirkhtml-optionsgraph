import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { DOCK_MARK, dockLineText, type DockPart } from "@/lib/dock-target";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  CartesianGrid,
  Line,
  ReferenceArea,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { deltaStrikes, discount, forwardPrice, greeksAt, quoteAt, smileVol } from "@/lib/black76";
import { smileReadMarkers, spaceSmileMarkerLabels } from "@/lib/delta-snap";
import { READOUTS, READOUT_GROUPS, type ReadoutId } from "@/lib/readouts";
import { describeCase, parseCaseNumber } from "@/lib/case-number";
import { useDeskStore } from "@/lib/desk-store";
import { LEVER_DEFINITIONS, LEVER_MEANING, type LeverId } from "@/lib/lever-definitions";
import { SYMBOLS, type PageEquations } from "@/lib/equations";
import { FORWARD_PRESETS } from "@/lib/forward-presets";
import {
  endInsidePulse,
  INSIDE_PULSE_MS,
  insideGlowClass,
  stepInsidePulse,
} from "@/lib/inside-pulse";
import { foldDefinition } from "@/lib/fold-text";
import { GHOST_DASH, GHOST_OPACITY, chartGhostLabel, spaceGhostLabels } from "@/lib/price-compare";
import { PRICE_PRESETS, pricePresetsByGroup } from "@/lib/price-presets";
import { presetNote } from "@/lib/scenario-nouns";
import { DELTA_PRESETS, deltaPresetLine } from "@/lib/delta-presets";
import { GREEKS_PRESETS } from "@/lib/greeks-presets";
import { collapseAndReveal, jumpToSection, scrollPageTo, APP_NAV_ID } from "@/lib/help-jump";
import { GREEKS_TRAVEL } from "@/lib/case-ranges";
import { forwardYDomain } from "@/lib/forward-view";

const NAV = [
  { to: "/intro", label: "Intro" },
  { to: "/", label: "Forward" },
  { to: "/price", label: "Price" },
  { to: "/delta", label: "Delta" },
  { to: "/iv", label: "IV" },
  { to: "/smile", label: "Smile" },
  { to: "/greeks", label: "Greeks" },
  { to: "/strategies", label: "Strategies" },
  { to: "/book", label: "Book" },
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
    const greeks = greeksAt(spot, probeStrike, time, rate, dividend, probeVol);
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
      greeks,
      time,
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

const HELP_SECTIONS = [
  { id: "how-to-read", label: "How to read the graph" },
  { id: "definitions", label: "Definitions" },
  { id: "equations", label: "Equations" },
  { id: "deeper-notes", label: "Deeper notes" },
] as const;

function sectionEl(id: string): HTMLElement | null {
  return document.getElementById(id);
}

function presentHelpIds(): string[] {
  return HELP_SECTIONS.map((s) => s.id).filter((id) => sectionEl(id));
}

function jumpTo(id: string) {
  jumpToSection(id);
}

function StuckLink() {
  function go() {
    const ids = presentHelpIds();
    const target = ids.includes("definitions")
      ? "definitions"
      : ids.includes("how-to-read")
        ? "how-to-read"
        : ids[0];
    if (!target) return;
    window.dispatchEvent(new CustomEvent("help-remember-scroll", { detail: window.scrollY }));
    jumpTo(target);
  }
  return (
    <button
      type="button"
      data-testid="stuck-link"
      onClick={go}
      className="mt-2 text-left text-sm text-brass underline decoration-brass/40 underline-offset-2"
    >
      Stuck? Definitions & equations ↓
    </button>
  );
}

function HelpJump() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [ids, setIds] = useState<string[]>([]);
  const [menu, setMenu] = useState(false);
  const [returnY, setReturnY] = useState<number | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const found = presentHelpIds();
    setIds(found);
    setMenu(false);
    setReturnY(null);
    setInView(false);
  }, [path]);

  useEffect(() => {
    function goHash() {
      const id = window.location.hash.replace(/^#/, "");
      if (id && presentHelpIds().includes(id)) {
        requestAnimationFrame(() => jumpToSection(id, "auto"));
      }
    }
    const timer = window.setTimeout(goHash, 0);
    window.addEventListener("hashchange", goHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", goHash);
    };
  }, [path, ids]);

  useEffect(() => {
    const onRemember = (event: Event) => {
      const y = (event as CustomEvent<number>).detail;
      if (typeof y === "number") setReturnY(y);
    };
    window.addEventListener("help-remember-scroll", onRemember);
    return () => window.removeEventListener("help-remember-scroll", onRemember);
  }, []);

  useEffect(() => {
    const els = ids.map((id) => sectionEl(id)).filter((el): el is HTMLElement => Boolean(el));
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { threshold: 0, rootMargin: "-4px 0px -35% 0px" },
    );
    for (const el of els) io.observe(el);
    return () => io.disconnect();
  }, [ids, path]);

  if (!ids.length) return null;

  const items = HELP_SECTIONS.filter((s) => ids.includes(s.id));
  const showBack = inView && returnY != null;
  const hideFab = inView && returnY == null;

  function go(id: string) {
    setReturnY(window.scrollY);
    setMenu(false);
    jumpTo(id);
  }

  function back() {
    const y = returnY ?? 0;
    setReturnY(null);
    setMenu(false);
    scrollPageTo(y);
  }

  return (
    <div
      data-testid="help-jump"
      className="fixed z-30 flex flex-col items-end gap-2 [touch-action:manipulation]"
      style={{
        right: "max(0.75rem, env(safe-area-inset-right))",
        bottom: "max(1rem, env(safe-area-inset-bottom))",
      }}
    >
      {menu && !showBack ? (
        <div
          role="menu"
          data-testid="help-menu"
          className="min-w-44 rounded-card border border-line bg-raised p-1 shadow-lg"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => go(item.id)}
              className="block min-h-11 w-full rounded-lg px-3 text-left text-sm text-fg"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {showBack ? (
        <button
          type="button"
          data-testid="help-back"
          onClick={back}
          className="min-h-11 rounded-full border border-brass bg-brass px-4 text-sm text-bg"
        >
          Back
        </button>
      ) : hideFab ? null : (
        <button
          type="button"
          data-testid="help-fab"
          aria-expanded={menu}
          aria-label="Jump to how to read, definitions, or equations"
          onClick={() => setMenu((open) => !open)}
          className="min-h-11 min-w-11 rounded-full border border-brass bg-brass px-3 text-sm text-bg"
        >
          ?
        </button>
      )}
    </div>
  );
}

export function PageShell({
  kicker,
  title,
  formula,
  formulaNote,
  children,
}: {
  kicker: string;
  title: string;
  /** One string, or parts that each stay on one line (they wrap between parts on a phone). */
  formula: string | readonly string[];
  /** Optional line under the formula that defines its symbols at first use. */
  formulaNote?: string;
  children: ReactNode;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    const nav = document.querySelector(`[data-testid="${APP_NAV_ID}"]`);
    const current = nav?.querySelector('[aria-current="page"]');
    current?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }, [path]);
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col px-4 pt-4 pb-24">
      <nav
        data-testid={APP_NAV_ID}
        className="sticky top-0 z-10 -mx-4 mb-4 flex flex-nowrap gap-1 overflow-x-auto border-b border-line bg-bg px-1 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-2"
      >
        {NAV.map((item) => {
          const active = path === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className={
                "flex min-h-11 min-w-[3.25rem] shrink-0 items-center justify-center rounded-full px-2.5 text-[11px] whitespace-nowrap sm:px-3 sm:text-sm md:min-w-0 md:flex-1 " +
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
        {typeof formula === "string" ? (
          <p className="mt-1 font-serif text-base text-muted">{formula}</p>
        ) : (
          <p
            className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-serif text-base text-muted"
            data-testid="page-formula"
          >
            {formula.map((part) => (
              <span key={part} className="whitespace-nowrap">
                {part}
              </span>
            ))}
          </p>
        )}
        {formulaNote ? (
          <p className="mt-1 text-xs leading-snug text-muted" data-testid="page-formula-note">
            {formulaNote}
          </p>
        ) : null}
        <StuckLink />
      </header>
      {children}
      <HelpJump />
    </div>
  );
}

export function SliderField({
  label,
  hint,
  reason,
  definition,
  definitionTerm,
  definitionText,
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
  /** Which lever this is. Shows its formal definition in a disclosure under the slider. */
  definition: LeverId;
  /** Scenario-specific formal name. Falls back to the shared lever term. */
  definitionTerm?: string;
  /** Scenario-specific first sentence of the definition. */
  definitionText?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  function stepBy(direction: number) {
    if (disabled) return;
    onChange(snap(value + direction * step, min, max, step));
  }

  function startEdit() {
    if (disabled) return;
    setDraft(String(value));
    setEditing(true);
  }

  function commitEdit() {
    setEditing(false);
    const parsed = Number(draft.replace(/[^0-9eE+.-]/g, ""));
    if (draft.trim() === "" || !Number.isFinite(parsed)) return;
    onChange(snap(parsed, min, max, step));
  }

  return (
    <div className={"py-1 " + (disabled ? "opacity-60" : "")}>
      <span className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm text-fg">
          {label}
          {disabled ? (
            <span className="rounded-full border border-line px-2 text-xs text-muted">Held</span>
          ) : null}
        </span>
        {editing ? (
          <input
            autoFocus
            aria-label={`${label} value`}
            inputMode={min < 0 ? "text" : "decimal"}
            enterKeyHint="done"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitEdit}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") setEditing(false);
            }}
            className="min-h-11 w-28 rounded-lg border border-brass bg-surface px-3 text-right text-base font-medium tabular-nums text-brass"
          />
        ) : (
          <button
            type="button"
            aria-label={`Type ${label} value`}
            disabled={disabled}
            onClick={startEdit}
            className="min-h-11 min-w-20 rounded-lg px-2 text-right text-base font-medium tabular-nums text-brass underline decoration-dotted decoration-brass/50 underline-offset-4 disabled:no-underline"
          >
            {display}
          </button>
        )}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={disabled}
          onClick={() => stepBy(-1)}
          className="min-h-12 min-w-12 shrink-0 rounded-full border border-line bg-raised text-xl text-fg select-none active:bg-line disabled:opacity-50"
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
          className="min-h-12 min-w-12 shrink-0 rounded-full border border-line bg-raised text-xl text-fg select-none active:bg-line disabled:opacity-50"
        >
          +
        </button>
      </div>
      {reason ? (
        <p data-testid={`case-reason-${label}`} className="text-xs leading-snug text-fg md:text-sm">
          {reason}
        </p>
      ) : null}
      {hint ? <p className="mt-0.5 text-xs leading-snug text-muted md:text-sm">{hint}</p> : null}
      <LeverDefinitionNote
        id={definition}
        label={label}
        term={definitionTerm}
        text={definitionText}
      />
    </div>
  );
}

function LeverDefinitionNote({
  id,
  label,
  term,
  text,
}: {
  id: LeverId;
  label: string;
  term?: string;
  text?: string;
}) {
  const def = LEVER_DEFINITIONS[id];
  return (
    <details data-testid={`definition-${id}`} className="group mt-1">
      <summary
        aria-label={`Definition of ${label}`}
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm text-brass select-none [&::-webkit-details-marker]:hidden"
      >
        <span className="inline-block w-3 text-xs transition-transform group-open:rotate-90">
          ▸
        </span>
        Definition
      </summary>
      <dl className="mb-2 space-y-2 rounded-card border border-line bg-surface p-3 text-sm">
        <div>
          <dt className="font-medium text-fg">{term ?? def.term}</dt>
          <dd className="text-muted">{text ?? def.definition}</dd>
        </div>
        <div>
          <dt className="text-xs tracking-[0.16em] text-brass uppercase">Lever</dt>
          <dd className="text-muted">
            A changeable input value in this page’s equation. This lever is {def.variable}
          </dd>
        </div>
        <div>
          <dt className="text-xs tracking-[0.16em] text-brass uppercase">Units</dt>
          <dd className="text-muted">{def.units}</dd>
        </div>
        <div>
          <dt className="text-xs tracking-[0.16em] text-brass uppercase">In the formula</dt>
          <dd className="text-muted">{def.role}</dd>
        </div>
        <div>
          <dt className="text-xs tracking-[0.16em] text-brass uppercase">Trend</dt>
          <dd className="text-muted">{def.trend}</dd>
        </div>
      </dl>
      <HideBar label="Hide definition" testId={`definition-${id}`} />
    </details>
  );
}

function snap(raw: number, min: number, max: number, step: number): number {
  const places = (step.toString().split(".")[1] || "").length;
  const next = min + Math.round((raw - min) / step) * step;
  return Number(Math.min(max, Math.max(min, next)).toFixed(places));
}

function CaseNumberEntry({ onEnter }: { onEnter: (caseNumber: number) => void }) {
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseCaseNumber(text);
    if (parsed == null) {
      setBad(true);
      return;
    }
    setBad(false);
    setText("");
    onEnter(parsed);
  }
  return (
    <form onSubmit={submit} className="mt-3" aria-label="Go to a case">
      <div className="flex items-center gap-2">
        <input
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setBad(false);
          }}
          inputMode="numeric"
          maxLength={6}
          placeholder="Enter a case number"
          aria-label="Case number"
          aria-invalid={bad}
          className="min-h-11 min-w-0 flex-1 rounded-card border border-line bg-bg px-3 text-base text-fg tabular-nums"
        />
        <button
          type="submit"
          className="min-h-11 rounded-full border border-line bg-raised px-4 text-sm text-fg"
        >
          Go
        </button>
      </div>
      <p className={"mt-1 text-xs " + (bad ? "text-fg" : "text-muted")}>
        {bad
          ? "Case numbers are five digits, 10000 to 59999."
          : "The first digit is the level: 1 is 10k, up to 5 for 50k."}
      </p>
    </form>
  );
}

/** One-shot 400ms pulse when a case first lands in the band. Shared by CaseMark and ChartDock. */
export function useInsidePulse(inside: boolean, resetKey: unknown): boolean {
  const [state, setState] = useState({ entered: false, pulse: false });
  const prevKey = useRef(resetKey);
  useEffect(() => {
    const reset = prevKey.current !== resetKey;
    prevKey.current = resetKey;
    setState((prev) => {
      const base = reset ? { entered: false, pulse: false } : prev;
      return stepInsidePulse(base, { inside });
    });
  }, [inside, resetKey]);
  useEffect(() => {
    if (!state.pulse) return;
    const timer = window.setTimeout(
      () => setState((prev) => endInsidePulse(prev)),
      INSIDE_PULSE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [state.pulse]);
  return state.pulse;
}

function FoldedText({ text }: { text: string }) {
  const fold = foldDefinition(text);
  if (!fold) return <>{text}</>;
  return (
    <>
      {fold.lead}{" "}
      <details className="group inline">
        <summary className="inline cursor-pointer list-none text-brass select-none [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">More</span>
          <span className="hidden group-open:inline">Less</span>
        </summary>
        <span className="block mt-1">{fold.rest}</span>
      </details>{" "}
    </>
  );
}

export function CaseMark({
  caseId,
  onNew,
  onEnter,
  task,
  note,
  scenario,
  constraint,
  thingsToNote,
  rows,
}: {
  caseId: number;
  onNew: () => void;
  /** Called with a valid case number (10000 to 59999) the person typed. Its leading digit is the level. */
  onEnter?: (caseNumber: number) => void;
  task: string;
  note?: string;
  /** Short illustrative story for this case. */
  scenario?: string;
  /** One-line constraint (ATM call, futures, earnings, …). */
  constraint?: string;
  /** Short decision consequence. Educational, not advice. */
  thingsToNote?: string;
  rows: {
    label: string;
    yours: number;
    low: number;
    high: number;
    format: (value: number) => string;
    /** When set, shown instead of format(yours). The band still uses format. */
    yoursLabel?: string;
    /** Book answer rows: the band would give the answer away, so it shows only once inside. */
    hideBand?: boolean;
  }[];
}) {
  const inside = rows.every((row) => row.yours >= row.low && row.yours <= row.high);
  const pulse = useInsidePulse(inside, caseId);
  return (
    <section
      className={
        "relative mb-4 rounded-card border border-line bg-surface p-4 " + insideGlowClass({ inside, pulse })
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.16em] text-brass uppercase">Case number</p>
          <p data-testid="case-number" className="font-serif text-3xl text-fg tabular-nums">
            {caseId}
          </p>
          <p data-testid="case-level" className="text-sm text-muted">
            {describeCase(caseId)}
          </p>
        </div>
        <button
          type="button"
          onClick={onNew}
          className="min-h-11 rounded-full border border-line bg-raised px-3 text-sm text-fg"
        >
          New case
        </button>
      </div>
      {onEnter ? <CaseNumberEntry onEnter={onEnter} /> : null}
      {scenario ? (
        <p data-testid="case-scenario" className="mt-3 text-sm text-muted">
          {scenario}
          <span> · illustrative</span>
        </p>
      ) : null}
      {constraint ? (
        <p data-testid="case-constraint" className="mt-2 text-sm text-fg">
          {constraint}
        </p>
      ) : null}
      {thingsToNote ? (
        <p data-testid="case-things-to-note" className="mt-2 text-sm text-muted">
          <span className="font-medium text-fg">Things to note. </span>
          {thingsToNote}
          <span> For teaching, not advice.</span>
        </p>
      ) : null}
      {note ? (
        <p className="mt-3 text-xs tracking-[0.16em] text-brass uppercase">Synthesized</p>
      ) : null}
      {note
        ? note.split("\n\n").map((paragraph) => (
            <p key={paragraph.slice(0, 48)} className="mt-3 text-sm text-fg">
              {paragraph}
            </p>
          ))
        : null}
      <p data-testid="case-task" className="mt-3 text-sm text-muted">{task}</p>
      <div className="mt-3 space-y-4">
        {rows.map((row) => {
          const rowInside = row.yours >= row.low && row.yours <= row.high;
          return (
            <div key={row.label}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-muted">{row.label}</span>
                <span
                  className={
                    "font-serif text-2xl tabular-nums " +
                    (rowInside ? "text-brass" : "text-fg") +
                    (pulse ? " inside-enter" : "")
                  }
                >
                  {row.yoursLabel ?? row.format(row.yours)}
                </span>
              </div>
              {row.hideBand && !rowInside ? (
                <p className="text-xs text-muted" data-testid="case-band-hidden">
                  Band hidden until you are inside: it would give the answer away.
                </p>
              ) : (
                <>
                  <p className="text-xs text-muted">
                    Band {row.format(row.low)} to {row.format(row.high)}
                  </p>
                  <BandTrack
                    yours={row.yours}
                    low={row.low}
                    high={row.high}
                    inside={rowInside}
                    pulse={pulse}
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
      {inside ? (
        <p
          data-testid="inside-mark"
          className={"mt-3 text-sm font-medium text-brass " + (pulse ? "inside-enter" : "")}
        >
          <span aria-hidden="true" className={"mr-1 " + (pulse ? "inside-check" : "")}>
            ✓
          </span>
          Inside
        </p>
      ) : null}
    </section>
  );
}

function BandTrack({
  yours,
  low,
  high,
  inside,
  pulse,
}: {
  yours: number;
  low: number;
  high: number;
  inside: boolean;
  pulse?: boolean;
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
        className={
          "absolute inset-y-0 rounded-full transition-colors duration-200 " +
          (inside ? "bg-brass" : "bg-brass/45") +
          (pulse ? " inside-enter" : "")
        }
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
  purpose,
  steps,
  terms,
  afterDefinitions,
  equations,
}: {
  /** The page's equation(s) with a "where" list of every symbol, shown last. */
  equations: PageEquations;
  /** What the page computes and why it matters for understanding options. */
  purpose: string[];
  steps: string[];
  terms: { term: string; def: string; id?: string; after?: ReactNode }[];
  /** Optional note or link shown under Definitions, before Equations. */
  afterDefinitions?: ReactNode;
}) {
  return (
    <section className="mt-8 border-t border-line pt-5">
      <div id="how-to-read" className="scroll-mt-[calc(4.75rem+env(safe-area-inset-top))]">
        <h2 className="font-serif text-xl">How to read the graph</h2>
        <h3 className="mt-3 text-xs tracking-[0.16em] text-brass uppercase">
          What this page is for
        </h3>
        {purpose.map((paragraph) => (
          <p key={paragraph.slice(0, 48)} className="mt-2 text-sm text-fg">
            {paragraph}
          </p>
        ))}
        <p className="mt-2 text-sm text-fg">
          {LEVER_MEANING} Tap Definition under a slider to see which variable it is and where it
          enters.
        </p>
        <h3 className="mt-5 text-xs tracking-[0.16em] text-brass uppercase">Reading the graph</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-fg">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      <details
        id="definitions"
        data-testid="definitions"
        ref={(el) => {
          if (el && !el.dataset.init) {
            el.dataset.init = "1";
            el.open = true;
          }
        }}
        className="group mt-5 scroll-mt-[calc(4.75rem+env(safe-area-inset-top))]"
      >
        <summary
          data-testid="definitions-toggle"
          className="flex min-h-11 cursor-pointer list-none items-center gap-2 select-none [&::-webkit-details-marker]:hidden"
        >
          <span className="inline-block w-3 text-xs text-brass transition-transform group-open:rotate-90">
            ▸
          </span>
          <h3 className="text-xs tracking-[0.16em] text-brass uppercase">Definitions</h3>
          <span className="ml-auto text-xs text-muted group-open:hidden">Show</span>
          <span className="ml-auto hidden text-xs text-muted group-open:inline">Hide</span>
        </summary>
        <dl className="mt-3 space-y-3">
          {terms.map((item) => (
            <div
              key={item.term}
              id={item.id}
              data-testid={item.id}
              className={item.id ? "scroll-mt-[calc(4.75rem+env(safe-area-inset-top))]" : undefined}
            >
              <dt className="text-sm text-fg">{item.term}</dt>
              <dd className="text-sm text-muted">
                <FoldedText text={item.def} />
                {item.after}
              </dd>
            </div>
          ))}
        </dl>
        <HideBar label="Hide definitions" testId="definitions" />
      </details>
      {afterDefinitions}
      <EquationBlock equations={equations} />
    </section>
  );
}

function EquationBlock({ equations }: { equations: PageEquations }) {
  return (
    <div
      id="equations"
      data-testid="equations"
      className="mt-6 scroll-mt-[calc(4.75rem+env(safe-area-inset-top))] border-t border-line pt-5"
    >
      <h3 className="text-xs tracking-[0.16em] text-brass uppercase">
        Equation{equations.equations.length > 1 ? "s" : ""}
      </h3>
      <div className="mt-3 space-y-2 rounded-card border border-line bg-surface p-3">
        {equations.equations.map((eq) => (
          <p key={eq.formula} className="font-serif text-lg text-fg">
            {eq.formula}
            <span className="ml-2 font-sans text-xs text-muted">{eq.label}</span>
          </p>
        ))}
      </div>
      <h4 className="mt-3 text-sm text-fg">where</h4>
      <dl className="mt-2 space-y-2">
        {equations.where.map((id) => {
          const def = SYMBOLS[id];
          return (
            <div key={id} className="grid grid-cols-[5rem_1fr] gap-x-3">
              <dt className="font-serif text-base text-brass">{def.symbol}</dt>
              <dd className="text-sm text-muted">
                {def.meaning} <span className="text-fg">Units:</span> {def.units}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

/**
 * Phone: the chart takes ~38svh (the small viewport, so it never grows when Safari's toolbar hides)
 * and is pinned under the nav by ChartDock. Desktop and tablet: the same fixed 14rem as before.
 */
/**
 * Every Greeks number, grouped, each row opening to its definition. One line per value so it stays
 * readable on a phone under the pinned chart. values holds the text to show for each readout.
 */
export function ReadoutPanel({
  values,
}: {
  values: Record<ReadoutId, { label?: string; text: string }[]>;
}) {
  return (
    <div data-testid="readouts" className="mt-4 space-y-5">
      {READOUT_GROUPS.map((group) => (
        <section key={group.title}>
          <h3 className="text-xs tracking-[0.16em] text-brass uppercase">{group.title}</h3>
          <div className="mt-2 divide-y divide-line border-y border-line">
            {group.ids.map((id) => {
              const def = READOUTS[id];
              return (
                <details key={id} data-testid={`readout-${id}`} className="group py-1">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3">
                    <span className="text-sm text-fg">
                      {def.term} <span className="font-serif text-muted">{def.symbol}</span>
                    </span>
                    <span className="text-right font-serif text-base text-fg tabular-nums">
                      {values[id].map((v, i) => (
                        <span key={i} className="ml-3 whitespace-nowrap">
                          {v.label ? (
                            <span className="mr-1 font-sans text-xs text-muted">{v.label}</span>
                          ) : null}
                          {v.text}
                        </span>
                      ))}
                    </span>
                  </summary>
                  <div className="pb-3 text-sm">
                    <p className="text-fg">{def.definition}</p>
                    <p className="mt-1 text-muted">
                      <span className="text-fg">Formula:</span> {def.formula}
                    </p>
                    <p className="mt-1 text-muted">
                      <span className="text-fg">Units:</span> {def.units}
                    </p>
                    <p className="mt-1 text-muted">
                      <span className="text-fg">Why it matters:</span> {def.why}
                    </p>
                    <HideBar label="Hide" testId={`readout-${id}`} />
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export function ChartFrame({
  children,
  compact = false,
}: {
  children: ReactNode;
  /** true: pinned docks (Delta, Greeks). "tight": Price (18svh, max 11rem), whose dock also holds a readout. */
  compact?: boolean | "tight";
}) {
  return (
    <div
      className={
        compact === "tight"
          ? "h-[18svh] max-h-[11rem] min-h-28 w-full md:h-56 md:max-h-none md:min-h-0"
          : compact
            ? "h-[32svh] max-h-[22rem] min-h-40 w-full md:h-56 md:max-h-none md:min-h-0"
            : "h-[38svh] max-h-[26rem] min-h-44 w-full md:h-56 md:max-h-none md:min-h-0"
      }
    >
      {children}
    </div>
  );
}

/**
 * Keeps the graph (and its one-line readout) in view on a phone while the levers under it scroll.
 * Wrap the dock and the lever panel in one parent: the dock sticks inside that parent and lets go
 * when the levers end, so the explainer below scrolls normally. At md and wider it is a plain block.
 * The nav above is 61px tall and z-10; the dock sits just under it with a solid background.
 */
export function ChartDock({
  children,
  lit = false,
  inside = false,
  pulseKey,
}: {
  children: ReactNode;
  lit?: boolean;
  /** Live or submitted-in-band flag; triggers the one-shot inside pulse. */
  inside?: boolean;
  /** Case id so a new case can pulse again. */
  pulseKey?: string | number;
}) {
  const pulse = useInsidePulse(inside, pulseKey ?? 0);
  return (
    <div
      data-testid="chart-dock"
      data-lit={lit ? "true" : "false"}
      data-pulse={pulse ? "true" : "false"}
      className={
        "sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-[5] -mx-4 border-b border-line bg-bg px-4 pt-2 pb-1 [touch-action:pan-y] md:relative md:mx-0 md:border-0 md:px-0 md:pt-0 md:pb-0" +
        " " +
        insideGlowClass({ inside, pulse, lit })
      }
    >
      {children}
    </div>
  );
}

function SmileTargetCross({ cx = 0, cy = 0, fill, stroke, strokeWidth = 2 }: { cx?: number; cy?: number; fill?: string; stroke?: string; strokeWidth?: number }) {
  const r = 6;
  return (
    <g data-testid="smile-goal-target">
      <circle cx={cx} cy={cy} r={r} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
      <path d={`M ${cx - r - 2} ${cy} L ${cx + r + 2} ${cy} M ${cx} ${cy - r - 2} L ${cx} ${cy + r + 2}`} stroke={stroke} strokeWidth={strokeWidth} fill="none" />
    </g>
  );
}

export function SmileChart({
  snapTicks,
  onSelectStrike,
  snapPulse,
  compact = false,
  readMarks = false,
  ghosts = [],
  goalMarks = [],
}: {
  /** Vertical labelled ticks at inspection snap strikes (ATM, 10Δ, 25Δ, …). */
  snapTicks?: { strike: number; label: string }[];
  /** Tap or drag the chart to move the inspection strike. */
  onSelectStrike?: (strike: number) => void;
  snapPulse?: boolean;
  compact?: boolean;
  /** 25Δ put (white) and 25Δ call (brass) dots, for the Smile page. */
  readMarks?: boolean;
  /** Pinned or stacked curves on the same 61-point grid (Compare ghosts, or a case's target/calm). */
  ghosts?: {
    id: number | string;
    label: string;
    iv: number[];
    stroke?: string;
    opacity?: number;
    dash?: string;
    width?: number;
  }[];
  /** Target (crosshair) and you (filled) markers for the value a case tracks. */
  goalMarks?: {
    id: string;
    role: "target" | "you";
    tone: "put" | "call" | "atm";
    strike: number;
    volPct: number;
    label: string;
  }[];
} = {}) {
  const model = useDeskModel();
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const convexity = useDeskStore((s) => s.convexity);
  const dragging = useRef(false);

  const ticks = useMemo(() => {
    const list = snapTicks ?? [];
    // 4% of F is about one label wide on a 402px, 70–130 smile chart, so 25Δ and 10Δ
    // do not overwrite each other at the default 30-day 22% smile.
    const minSep = 0.04 * model.forward;
    let lastShown: number | null = null;
    return list.map((tick) => {
      const onForward = Math.abs(tick.strike - model.forward) / model.forward < 1e-6;
      const isAtm = tick.label === "ATM" || onForward;
      const showLabel =
        !onForward && (isAtm || lastShown == null || Math.abs(tick.strike - lastShown) >= minSep);
      if (isAtm || showLabel) lastShown = tick.strike;
      return { ...tick, showLabel, onForward };
    });
  }, [snapTicks, model.forward]);
  const atmTick = ticks.find((tick) => tick.label === "ATM" || tick.onForward);

  function pick(
    state: { activePayload?: { payload?: { strike?: number } }[]; activeLabel?: unknown } | null,
  ) {
    if (!state || !onSelectStrike) return;
    const raw = state.activePayload?.[0]?.payload?.strike ?? state.activeLabel;
    const strike = typeof raw === "number" ? raw : Number(raw);
    if (Number.isFinite(strike)) onSelectStrike(strike);
  }

  const interactive = Boolean(onSelectStrike);
  const marks = useMemo(() => {
    if (!readMarks) return [];
    return spaceSmileMarkerLabels(
      smileReadMarkers({
        forward: model.forward,
        time: model.time,
        atm: atmPct / 100,
        slope,
        convexity,
      }),
      model.forward,
    ).filter((mark) => mark.id !== "skew-90");
  }, [readMarks, model.forward, model.time, atmPct, slope, convexity]);
  const markFill: Record<string, string> = {
    "skew-90": "var(--color-muted)",
    "put-25": "var(--color-put)",
    "call-25": "var(--color-brass)",
  };
  const data = useMemo(
    () =>
      ghosts.length
        ? model.points.map((point, i) => {
            const row: Record<string, number> = { ...point };
            for (const ghost of ghosts) row[`ghost${ghost.id}`] = ghost.iv[i] ?? NaN;
            return row;
          })
        : model.points,
    [ghosts, model.points],
  );

  return (
    <ChartFrame compact={compact}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: snapTicks?.length || readMarks ? 16 : 8, right: 4, left: 0, bottom: 0 }}
          onMouseDown={
            interactive
              ? (state) => {
                  dragging.current = true;
                  pick(state);
                }
              : undefined
          }
          onMouseMove={
            interactive
              ? (state) => {
                  if (dragging.current) pick(state);
                }
              : undefined
          }
          onMouseUp={
            interactive
              ? () => {
                  dragging.current = false;
                }
              : undefined
          }
          onMouseLeave={
            interactive
              ? () => {
                  dragging.current = false;
                }
              : undefined
          }
          onClick={interactive ? (state) => pick(state) : undefined}
        >
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis
            dataKey="strike"
            type="number"
            domain={["dataMin", "dataMax"]}
            tick={AXIS}
            stroke={AXIS.stroke}
            tickFormatter={(v: number) => v.toFixed(0)}
          />
          <YAxis
            tick={AXIS}
            stroke={AXIS.stroke}
            width={40}
            unit="%"
            domain={[
              (min: number) => Math.max(0, Math.floor((min - 2) / 5) * 5),
              (max: number) => Math.ceil((max + 2) / 5) * 5,
            ]}
            allowDecimals={false}
          />
          <Tooltip content={<ChartTip suffix="%" />} />
          <ReferenceLine
            x={model.forward}
            stroke="var(--color-muted)"
            strokeDasharray="4 4"
            label={
              atmTick
                ? {
                    value: atmTick.label,
                    position: "insideTop",
                    fontSize: 9,
                    fill: "var(--color-muted)",
                  }
                : undefined
            }
          />
          {ticks
            .filter((tick) => !tick.onForward)
            .map((tick) => (
              <ReferenceLine
                key={tick.label + tick.strike}
                x={tick.strike}
                stroke="var(--color-muted)"
                strokeDasharray="2 3"
                label={
                  tick.showLabel
                    ? {
                        value: tick.label,
                        position: "insideTop",
                        fontSize: 9,
                        fill: "var(--color-muted)",
                      }
                    : undefined
                }
              />
            ))}
          {interactive ? (
            <ReferenceLine
              x={model.probeStrike}
              stroke="var(--color-brass)"
              strokeWidth={snapPulse ? 3 : 2}
            />
          ) : null}
          {ghosts.map((ghost, n) => (
            <Line
              key={String(ghost.id)}
              type="monotone"
              dataKey={`ghost${ghost.id}`}
              name={ghost.label}
              stroke={ghost.stroke ?? "var(--color-brass)"}
              strokeOpacity={ghost.opacity ?? GHOST_OPACITY}
              strokeDasharray={ghost.dash ?? GHOST_DASH[n % GHOST_DASH.length]}
              strokeWidth={ghost.width ?? 1.5}
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
          ))}
          <Line
            type="monotone"
            dataKey="iv"
            name="IV"
            stroke="var(--color-brass)"
            strokeWidth={2}
            dot={false}
            activeDot={interactive ? { r: 5 } : undefined}
            isAnimationActive={false}
          />
          {marks.map((mark) => (
            <ReferenceDot
              key={mark.id}
              x={mark.strike}
              y={Number(mark.volPct.toFixed(2))}
              r={4}
              fill={markFill[mark.id]}
              stroke="var(--color-bg)"
              strokeWidth={1}
              data-testid={`smile-mark-${mark.id}`}
              label={
                mark.showLabel && !snapTicks?.length
                  ? {
                      value: mark.label,
                      position: mark.id === "call-25" ? "right" : "top",
                      fontSize: 9,
                      fill: markFill[mark.id],
                    }
                  : undefined
              }
            />
          ))}
          {goalMarks.map((mark) => {
            const tone =
              mark.tone === "put" ? "var(--color-put)" : mark.tone === "call" ? "var(--color-brass)" : "var(--color-fg)";
            const isTarget = mark.role === "target";
            return (
              <ReferenceDot
                key={mark.id}
                x={mark.strike}
                y={Number(mark.volPct.toFixed(2))}
                r={isTarget ? 6 : 5}
                fill={isTarget ? "var(--color-bg)" : tone}
                stroke={tone}
                strokeWidth={isTarget ? 2 : 1.5}
                data-testid={isTarget ? "smile-goal-target" : "smile-goal-you"}
                shape={isTarget ? SmileTargetCross : undefined}
                label={
                  isTarget
                    ? { value: mark.label, position: "top", fontSize: 9, fill: tone }
                    : undefined
                }
              />
            );
          })}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/**
 * The forward for every expiry: F(T) = S·exp((r−q)T) against days. Spot is the dashed line, your
 * days is the gold vertical line, and the case band (when the case is on) is the shaded strip.
 */
export function ForwardChart({
  band,
  inside = false,
  showYours = true,
}: {
  band?: { low: number; high: number };
  /** Hide your point (Type mode before a guess is in). */
  showYours?: boolean;
  /** Your forward is in the band: the strip and your point breathe (5 s, static under reduced motion). */
  inside?: boolean;
}) {
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const days = useDeskStore((s) => s.days);
  const points = useMemo(() => {
    const out = [];
    for (let d = 0; d <= 365; d += 5) {
      out.push({
        days: d,
        forward: Number(forwardPrice(spot, ratePct / 100, divPct / 100, d / 365).toFixed(3)),
      });
    }
    return out;
  }, [spot, ratePct, divPct]);
  const yours = forwardPrice(spot, ratePct / 100, divPct / 100, days / 365);
  const curve = useMemo(() => {
    const ys = points.map((p) => p.forward);
    return { min: Math.min(...ys), max: Math.max(...ys) };
  }, [points]);
  const domain = forwardYDomain(curve, spot, band);
  const low = band?.low;
  const high = band?.high;
  return (
    <ChartFrame>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis dataKey="days" type="number" domain={[0, 365]} tick={AXIS} stroke={AXIS.stroke} />
          <YAxis
            tick={AXIS}
            stroke={AXIS.stroke}
            width={44}
            domain={domain}
            allowDataOverflow
            tickFormatter={(v: number) => v.toFixed(1)}
          />
          <Tooltip content={<ChartTip labelPrefix="Day " digits={2} />} />
          {low != null && high != null ? (
            <ReferenceArea
              y1={low}
              y2={high}
              fill="var(--color-brass)"
              fillOpacity={inside ? 0.3 : 0.2}
              className={inside ? "band-breathe" : undefined}
            />
          ) : null}
          <ReferenceLine y={spot} stroke="var(--color-muted)" strokeDasharray="4 4" />
          <ReferenceLine x={days} stroke="var(--color-brass)" />
          <Line
            type="monotone"
            dataKey="forward"
            name="Forward"
            stroke="var(--color-brass)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          {showYours ? (
            <ReferenceDot
              x={days}
              y={yours}
              r={5}
              shape={(props: { cx?: number; cy?: number }) => (
                <g data-testid="forward-yours-dot" data-inside={inside ? "true" : "false"}>
                  {inside ? (
                    <circle
                      className="inside-ring"
                      cx={props.cx}
                      cy={props.cy}
                      r={9}
                      fill="none"
                      stroke="color-mix(in srgb, var(--color-brass) 70%, white)"
                      strokeWidth={2}
                    />
                  ) : null}
                  <circle
                    cx={props.cx}
                    cy={props.cy}
                    r={5}
                    fill={inside ? "var(--color-brass)" : "var(--color-bg)"}
                    stroke="var(--color-brass)"
                    strokeWidth={2}
                  />
                </g>
              )}
            />
          ) : null}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function PriceChart({
  putFocus = false,
  ghosts = [],
  compact = false,
}: {
  putFocus?: boolean;
  /** Shorter frame (32svh) so the pinned dock leaves room for the levers on a phone. */
  compact?: boolean;
  /** Pinned compare curves. Drawn under the live call and put. */
  ghosts?: { id: number; label: string; points: { strike: number; call: number; put: number }[] }[];
} = {}) {
  const model = useDeskModel();
  const inspectColor = putFocus ? "var(--color-put)" : "var(--color-brass)";
  const strikes = [
    ...model.points.map((p) => p.strike),
    ...ghosts.flatMap((g) => g.points.map((p) => p.strike)),
  ];
  const lo = strikes.length ? Math.min(...strikes) : undefined;
  const hi = strikes.length ? Math.max(...strikes) : undefined;
  const endLabels = spaceGhostLabels(
    ghosts.map((g) => {
      const last = g.points[g.points.length - 1];
      return { id: g.id, label: g.label, y: (putFocus ? last?.put : last?.call) ?? 0 };
    }),
  );
  return (
    <ChartFrame compact={compact ? "tight" : false}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={model.points}
          margin={{ top: 8, right: ghosts.length ? 48 : 4, left: 0, bottom: 0 }}
        >
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis
            dataKey="strike"
            type="number"
            domain={lo != null && hi != null ? [lo, hi] : ["dataMin", "dataMax"]}
            tick={AXIS}
            stroke={AXIS.stroke}
            tickFormatter={(v: number) => v.toFixed(0)}
          />
          <YAxis tick={AXIS} stroke={AXIS.stroke} width={40} />
          {/* Phone: one compact line pinned to the top edge, clamped inside the plot, never under the finger. */}
          <Tooltip
            content={<ChartTip compact inline only={["Call", "Put"]} />}
            allowEscapeViewBox={{ x: false, y: false }}
            wrapperStyle={{ pointerEvents: "none", zIndex: 1 }}
            position={{ y: 0 }}
            offset={14}
            isAnimationActive={false}
            cursor={{ stroke: "var(--color-muted)", strokeDasharray: "3 3" }}
          />
          {ghosts.map((ghost, i) => {
            const dash = GHOST_DASH[i] ?? GHOST_DASH[0];
            const end = endLabels.find((item) => item.id === ghost.id);
            const last = ghost.points[ghost.points.length - 1];
            const labelFill = putFocus ? "var(--color-put)" : "var(--color-brass)";
            return [
              <Line
                key={`${ghost.id}-call`}
                data={ghost.points}
                type="monotone"
                dataKey="call"
                name={`Call ${ghost.label}`}
                stroke="var(--color-brass)"
                strokeOpacity={GHOST_OPACITY}
                strokeDasharray={dash}
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
                legendType="none"
              />,
              <Line
                key={`${ghost.id}-put`}
                data={ghost.points}
                type="monotone"
                dataKey="put"
                name={`Put ${ghost.label}`}
                stroke="var(--color-put)"
                strokeOpacity={GHOST_OPACITY}
                strokeDasharray={dash}
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
                legendType="none"
              />,
              end?.showLabel && last ? (
                <ReferenceDot
                  key={`${ghost.id}-label`}
                  x={last.strike}
                  y={putFocus ? last.put : last.call}
                  r={0}
                  fill="none"
                  stroke="none"
                  label={{
                    value: chartGhostLabel(ghost.label),
                    position: "right",
                    fontSize: 9,
                    fill: labelFill,
                  }}
                />
              ) : null,
            ];
          })}
          <ReferenceLine x={model.probeStrike} stroke={inspectColor} />
          <Line
            type="monotone"
            dataKey="call"
            name="Call"
            stroke="var(--color-brass)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="put"
            name="Put"
            stroke="var(--color-put)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function DeltaChart({
  snapTicks,
  onSelectStrike,
  snapPulse,
  compact = false,
  targetDelta,
}: {
  /** Vertical labelled ticks at inspection snap strikes (ATM, 10Δ, 25Δ, …). */
  snapTicks?: { strike: number; label: string }[];
  /** Tap or drag the chart to move the inspection strike. */
  onSelectStrike?: (strike: number) => void;
  snapPulse?: boolean;
  /** true: 32svh; "tight": 18svh / max 11rem (Delta on phones). */
  compact?: boolean | "tight";
  /** Signed forward delta a case asks for (−0.2 for the 20Δ put). Draws a dashed brass line there. */
  targetDelta?: number;
}) {
  const model = useDeskModel();
  const dragging = useRef(false);
  const ticks = useMemo(() => {
    const list = snapTicks ?? [];
    return list.map((tick, i) => {
      const prev = list[i - 1];
      const next = list[i + 1];
      const hide =
        (prev != null && Math.abs(tick.strike - prev.strike) / model.forward < 0.015) ||
        (next != null &&
          Math.abs(tick.strike - next.strike) / model.forward < 0.015 &&
          tick.label !== "ATM");
      return { ...tick, showLabel: tick.label === "ATM" || !hide };
    });
  }, [snapTicks, model.forward]);

  function pick(
    state: { activePayload?: { payload?: { strike?: number } }[]; activeLabel?: unknown } | null,
  ) {
    if (!state || !onSelectStrike) return;
    const raw = state.activePayload?.[0]?.payload?.strike ?? state.activeLabel;
    const strike = typeof raw === "number" ? raw : Number(raw);
    if (Number.isFinite(strike)) onSelectStrike(strike);
  }

  return (
    <ChartFrame compact={compact}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={model.points}
          margin={{ top: 16, right: 8, left: 0, bottom: 0 }}
          onMouseDown={(state) => {
            dragging.current = true;
            pick(state);
          }}
          onMouseMove={(state) => {
            if (dragging.current) pick(state);
          }}
          onMouseUp={() => {
            dragging.current = false;
          }}
          onMouseLeave={() => {
            dragging.current = false;
          }}
          onClick={(state) => pick(state)}
        >
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis
            dataKey="strike"
            type="number"
            domain={["dataMin", "dataMax"]}
            tick={AXIS}
            stroke={AXIS.stroke}
            tickFormatter={(v: number) => v.toFixed(0)}
          />
          <YAxis tick={AXIS} stroke={AXIS.stroke} width={40} domain={[-1, 1]} />
          <Tooltip
            content={<ChartTip digits={3} compact={Boolean(compact)} />}
            allowEscapeViewBox={{ x: false, y: false }}
            wrapperStyle={{ pointerEvents: "none" }}
          />
          <ReferenceLine y={0.25} stroke="var(--color-line)" />
          <ReferenceLine y={-0.25} stroke="var(--color-line)" />
          {targetDelta != null ? (
            <ReferenceLine
              y={targetDelta}
              stroke="var(--color-brass)"
              strokeDasharray="5 4"
              label={{
                value: `Δ ${targetDelta < 0 ? "−" : "+"}${Math.abs(targetDelta).toFixed(2)}`,
                position: targetDelta < 0 ? "insideBottomLeft" : "insideTopLeft",
                fontSize: 9,
                fill: "var(--color-brass)",
              }}
            />
          ) : null}
          <ReferenceLine y={0} stroke="var(--color-muted)" strokeDasharray="3 3" />
          {ticks.map((tick) => (
            <ReferenceLine
              key={tick.label + tick.strike}
              x={tick.strike}
              stroke="var(--color-muted)"
              strokeDasharray="2 3"
              label={
                tick.showLabel
                  ? {
                      value: tick.label,
                      position: "insideTop",
                      fontSize: 9,
                      fill: "var(--color-muted)",
                    }
                  : undefined
              }
            />
          ))}
          <ReferenceLine
            x={model.probeStrike}
            stroke="var(--color-brass)"
            strokeWidth={snapPulse ? 3 : 2}
          />
          <Line
            type="monotone"
            dataKey="callDelta"
            name="Call Δ"
            stroke="var(--color-brass)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: compact ? 4 : 5 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="putDelta"
            name="Put Δ"
            stroke="var(--color-put)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: compact ? 4 : 5 }}
            isAnimationActive={false}
          />
          {/* Reader dots: where the read-at strike meets each curve. They move with the strike; the curves do not. */}
          <ReferenceDot
            x={model.probeStrike}
            y={model.probe.forwardCallDelta}
            r={compact ? 4 : 5}
            fill="var(--color-brass)"
            stroke="var(--color-bg)"
            strokeWidth={1.5}
            data-testid="delta-reader-dot-call"
          />
          <ReferenceDot
            x={model.probeStrike}
            y={model.probe.forwardPutDelta}
            r={compact ? 4 : 5}
            fill="var(--color-put)"
            stroke="var(--color-bg)"
            strokeWidth={1.5}
            data-testid="delta-reader-dot-put"
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/** Model call price against vol, with the market price as a horizontal line. */
export function IvPriceChart({
  market,
  band,
  volMin,
  volMax,
  strike,
  spot,
  ratePct,
  divPct,
  days,
  volPct,
}: {
  market: number;
  band?: { low: number; high: number };
  volMin: number;
  volMax: number;
  strike: number;
  spot: number;
  ratePct: number;
  divPct: number;
  days: number;
  /** Omit, or pass undefined, to hide the vertical guess / lever marker. */
  volPct?: number;
}) {
  const points = useMemo(() => {
    const time = days / 365;
    const rate = ratePct / 100;
    const dividend = divPct / 100;
    const forward = forwardPrice(spot, rate, dividend, time);
    const out = [];
    for (let v = volMin; v <= volMax + 1e-9; v += 1) {
      const price = quoteAt(forward, strike, time, rate, dividend, v / 100).call;
      out.push({ vol: v, price: Number(price.toFixed(4)) });
    }
    return out;
  }, [spot, ratePct, divPct, days, strike, volMin, volMax]);
  const low = band?.low;
  const high = band?.high;
  return (
    <ChartFrame>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis
            dataKey="vol"
            type="number"
            domain={[volMin, volMax]}
            tick={AXIS}
            stroke={AXIS.stroke}
            tickFormatter={(v: number) => `${v}`}
          />
          <YAxis
            tick={AXIS}
            stroke={AXIS.stroke}
            width={44}
            domain={[
              (min: number) => Math.floor(Math.min(min, low ?? min, market) * 10) / 10,
              (max: number) => Math.ceil(Math.max(max, high ?? max, market) * 10) / 10,
            ]}
            tickFormatter={(v: number) => v.toFixed(2)}
          />
          <Tooltip content={<ChartTip labelPrefix="Vol " suffix="" digits={3} />} />
          {low != null && high != null ? (
            <ReferenceArea
              y1={low}
              y2={high}
              fill="var(--color-brass)"
              fillOpacity={0.32}
              ifOverflow="visible"
            />
          ) : null}
          <ReferenceLine y={market} stroke="var(--color-muted)" strokeDasharray="4 4" />
          {volPct != null ? <ReferenceLine x={volPct} stroke="var(--color-brass)" /> : null}
          <Line
            type="monotone"
            dataKey="price"
            name="Model"
            stroke="var(--color-brass)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/** Solved IVs at each quoted strike. The true smile appears once every strike is inside. */
export function IvSmileChart({
  points,
  curve,
}: {
  points: { strikePct: number; volPct: number; inside: boolean }[];
  curve?: { strikePct: number; volPct: number }[];
}) {
  const xs = points.map((p) => p.strikePct);
  const minX = Math.min(80, ...xs) - 2;
  const maxX = Math.max(120, ...xs) + 2;
  return (
    <div className="h-36 w-full md:h-44">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis
            dataKey="strikePct"
            type="number"
            domain={[minX, maxX]}
            tick={AXIS}
            stroke={AXIS.stroke}
            tickFormatter={(v: number) => `${v}%`}
          />
          <YAxis
            tick={AXIS}
            stroke={AXIS.stroke}
            width={60}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => `${v.toFixed(1)}%`}
          />
          <Tooltip content={<ChartTip labelPrefix="K/F " suffix="%" digits={1} />} />
          <ReferenceLine x={100} stroke="var(--color-muted)" strokeDasharray="4 4" />
          {curve && curve.length ? (
            <Line
              type="monotone"
              data={curve}
              dataKey="volPct"
              name="σ(k)"
              stroke="var(--color-brass)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          ) : null}
          <Line
            type="linear"
            data={points}
            dataKey="volPct"
            name="Your IV"
            stroke="var(--color-fg)"
            strokeWidth={1.5}
            dot={{ r: 4, fill: "var(--color-brass)", stroke: "var(--color-bg)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Named teaching setups for the Forward page. Picking one turns Case off and loads the levers. */
export function ForwardPresetRow({ onApply }: { onApply?: () => void }) {
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const days = useDeskStore((s) => s.days);
  const apply = useDeskStore((s) => s.applyForwardPreset);
  const active = FORWARD_PRESETS.find(
    (preset) =>
      Math.abs(spot - preset.spot) < 1e-9 &&
      Math.abs(ratePct - preset.ratePct) < 1e-9 &&
      Math.abs(divPct - preset.divPct) < 1e-9 &&
      Math.abs(days - preset.days) < 1e-9,
  );
  return (
    <div className="mt-2" data-testid="forward-presets">
      <p className="mb-2 text-sm text-muted">
        Examples of carry. Picking one turns Case off and sets the levers.
      </p>
      <div className="flex flex-wrap gap-2">
        {FORWARD_PRESETS.map((preset) => {
          const on = active?.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`forward-preset-${preset.id}`}
              aria-pressed={on}
              onClick={() => {
                apply(preset);
                onApply?.();
              }}
              className={
                "min-h-11 rounded-full border px-3 text-sm " +
                (on ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
              }
            >
              {preset.name}
            </button>
          );
        })}
      </div>
      {active ? (
        <p data-testid="forward-preset-desc" className="mt-2 text-sm text-muted">
          {active.description}
        </p>
      ) : null}
    </div>
  );
}

export function DeltaPresetRow() {
  const days = useDeskStore((s) => s.days);
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const probePct = useDeskStore((s) => s.probePct);
  const apply = useDeskStore((s) => s.applyDeltaPreset);
  const active = DELTA_PRESETS.find(
    (preset) =>
      Math.abs(days - preset.days) < 1e-9 &&
      Math.abs(atmPct - preset.atmPct) < 1e-9 &&
      Math.abs(slope - preset.slope) < 1e-9 &&
      Math.abs(probePct - preset.probePct) < 1e-9,
  );
  const facts = active ? deltaPresetLine(active) : null;
  return (
    <div className="mt-2" data-testid="delta-presets">
      <p className="mb-2 text-sm text-muted">
        Examples of delta. Picking one turns Case off and sets the levers. Vols and days are
        illustrative, for teaching only.
      </p>
      <div className="flex flex-wrap gap-2">
        {DELTA_PRESETS.map((preset) => {
          const on = active?.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`delta-preset-${preset.id}`}
              aria-pressed={on}
              onClick={() => apply(preset)}
              className={
                "min-h-9 rounded-full border px-2.5 text-xs md:min-h-11 md:px-3 md:text-sm " +
                (on ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
              }
            >
              {preset.name}
            </button>
          );
        })}
      </div>
      {active && facts ? (
        <div className="mt-2 space-y-2 text-sm text-muted" data-testid="delta-preset-desc">
          <p>{active.description}</p>
          <p className="text-fg" data-testid="delta-preset-line">
            {facts.line}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function PricePresetRow({ onApply }: { onApply?: () => void }) {
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const days = useDeskStore((s) => s.days);
  const atmPct = useDeskStore((s) => s.atmPct);
  const probePct = useDeskStore((s) => s.probePct);
  const apply = useDeskStore((s) => s.applyPricePreset);
  const active = PRICE_PRESETS.find(
    (preset) =>
      Math.abs(spot - preset.spot) < 1e-9 &&
      Math.abs(ratePct - preset.ratePct) < 1e-9 &&
      Math.abs(divPct - preset.divPct) < 1e-9 &&
      Math.abs(days - preset.days) < 1e-9 &&
      Math.abs(atmPct - preset.atmPct) < 1e-9 &&
      Math.abs(probePct - preset.probePct) < 1e-9,
  );
  const groups = pricePresetsByGroup();
  return (
    <div className="mt-2" data-testid="price-presets">
      <p className="mb-2 text-sm text-muted">
        Examples of price. Picking one turns Case off and sets the levers. Rates, vols, and yields
        are illustrative, for teaching only.
      </p>
      <label className="block">
        <span className="mb-1 block text-sm text-muted">Scenario</span>
        <select
          data-testid="price-preset-select"
          aria-label="Price scenario"
          value={active?.id ?? ""}
          onChange={(event) => {
            const preset = PRICE_PRESETS.find((item) => item.id === event.target.value);
            if (!preset) return;
            apply(preset);
            onApply?.();
          }}
          className="min-h-11 w-full max-w-full rounded-lg border border-line bg-raised px-3 text-sm text-fg [color-scheme:dark]"
        >
          <option value="">Choose a scenario</option>
          {groups.map((entry) => (
            <optgroup key={entry.group} label={entry.group}>
              {entry.presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {active ? (
        <p data-testid="price-preset-desc" className="mt-2 text-sm text-muted">
          {active.description}
        </p>
      ) : null}
      {active && presetNote(active.id) ? (
        <p data-testid="price-preset-note" className="mt-2 text-sm text-muted">
          <span className="font-medium text-fg">Things to note. </span>
          {presetNote(active.id)}
          <span> For teaching, not advice.</span>
        </p>
      ) : null}
    </div>
  );
}

export function GreeksPresetRow() {
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const days = useDeskStore((s) => s.days);
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const convexity = useDeskStore((s) => s.convexity);
  const probePct = useDeskStore((s) => s.probePct);
  const apply = useDeskStore((s) => s.applyGreeksPreset);
  const active = GREEKS_PRESETS.find(
    (preset) =>
      Math.abs(spot - preset.spot) < 1e-9 &&
      Math.abs(ratePct - preset.ratePct) < 1e-9 &&
      Math.abs(divPct - preset.divPct) < 1e-9 &&
      Math.abs(days - preset.days) < 1e-9 &&
      Math.abs(atmPct - preset.atmPct) < 1e-9 &&
      Math.abs(slope - preset.slope) < 1e-9 &&
      Math.abs(convexity - preset.convexity) < 1e-9 &&
      Math.abs(probePct - preset.probePct) < 1e-9,
  );
  return (
    <div className="mt-2" data-testid="greeks-presets">
      <p className="mb-2 text-sm text-muted">
        Examples of a single-strike quote. Picking one turns the tighter strike range off and sets
        the levers. Rates, vols, and yields are illustrative, for teaching only.
      </p>
      <div className="flex flex-wrap gap-2">
        {GREEKS_PRESETS.map((preset) => {
          const on = active?.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`greeks-preset-${preset.id}`}
              aria-pressed={on}
              onClick={() => apply(preset)}
              className={
                "min-h-9 rounded-full border px-2.5 text-xs md:min-h-11 md:text-sm " +
                (on ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
              }
            >
              {preset.name}
            </button>
          );
        })}
      </div>
      {active ? (
        <p data-testid="greeks-preset-desc" className="mt-2 text-sm text-muted">
          {active.description}
        </p>
      ) : null}
    </div>
  );
}

function ChartTip({
  active,
  payload,
  label,
  suffix = "",
  digits = 2,
  labelPrefix = "K ",
  compact = false,
  inline = false,
  only,
}: {
  labelPrefix?: string;
  /** One line (“K 100.0 · Call 2.17 · Put 2.17”), for the short Price dock. */
  inline?: boolean;
  /** Show only these series (e.g. the live Call/Put, not the Compare ghosts). */
  only?: string[];
  /** Smaller box for the short phone charts (Delta, Greeks), so it does not cover the curves. */
  compact?: boolean;
  active?: boolean;
  payload?: Array<{ name?: string; value?: number }>;
  label?: number | string;
  suffix?: string;
  digits?: number;
}) {
  if (!active || !payload?.length) return null;
  const rows = only ? payload.filter((row) => row.name != null && only.includes(row.name)) : payload;
  if (inline) {
    return (
      <div
        data-testid="chart-tip-inline"
        className="max-w-[14rem] rounded-md border border-line bg-raised/90 px-2 py-0.5 text-[11px] leading-tight whitespace-nowrap tabular-nums text-fg md:max-w-none md:px-3 md:py-1 md:text-sm"
      >
        <span className="text-muted">
          {labelPrefix}
          {typeof label === "number" ? label.toFixed(1) : label}
        </span>
        {rows.map((row) => (
          <span key={row.name}>
            {" · "}
            {row.name} {typeof row.value === "number" ? row.value.toFixed(digits) : row.value}
            {suffix}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div
      className={
        "rounded-md border border-line bg-raised " +
        (compact
          ? "px-2 py-1 text-xs leading-tight md:px-3 md:py-2 md:text-sm"
          : "px-3 py-2 text-sm")
      }
    >
      <p className="mb-1 text-muted">
        {labelPrefix}
        {typeof label === "number" ? label.toFixed(1) : label}
      </p>
      {rows.map((row) => (
        <p key={row.name} className="tabular-nums text-fg">
          {row.name} {typeof row.value === "number" ? row.value.toFixed(digits) : row.value}
          {suffix}
        </p>
      ))}
    </div>
  );
}

/**
 * A labelled on/off switch. `onText` and `offText` show the state in words, so it never has to be
 * guessed from the knob. A locked switch stays tappable: it explains why it cannot move instead of
 * doing nothing (`lockedNote`, announced as a status).
 */
export function HoldSwitch({
  label,
  on,
  locked,
  onToggle,
  onText = "On",
  offText = "Off",
  lockedText,
  lockedNote,
}: {
  label: string;
  on: boolean;
  locked: boolean;
  onToggle: () => void;
  onText?: string;
  offText?: string;
  lockedText?: string;
  lockedNote?: string;
}) {
  const [note, setNote] = useState(false);
  const state = locked && lockedText ? lockedText : on ? onText : offText;
  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-disabled={locked}
        aria-label={label}
        onClick={() => {
          if (locked) {
            setNote((shown) => !shown);
            return;
          }
          onToggle();
        }}
        className={
          "flex min-h-12 w-full items-center justify-between gap-2 rounded-full border bg-surface px-3 text-sm select-none " +
          (locked ? "border-line opacity-70" : "border-line active:bg-raised")
        }
      >
        <span className="flex min-w-0 flex-col items-start text-left leading-tight">
          <span className={on ? "text-fg" : "text-muted"}>{label}</span>
          <span className="text-xs text-muted">{state}</span>
        </span>
        <span
          className={"relative h-6 w-11 shrink-0 rounded-full " + (on ? "bg-brass" : "bg-line")}
        >
          <span
            className={
              "absolute top-0.5 left-0.5 size-5 rounded-full bg-bg transition-transform " +
              (on ? "translate-x-5" : "translate-x-0")
            }
          />
        </span>
      </button>
      {locked && note && lockedNote ? (
        <p role="status" className="mt-1 px-3 text-xs text-muted">
          {lockedNote}
        </p>
      ) : null}
    </div>
  );
}

/** The Case switch every page shares. Says what each state does, in words. */
export function CaseSwitch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <HoldSwitch
      label="Case"
      on={on}
      locked={false}
      onToggle={onToggle}
      onText="On: levers limited to the case"
      offText="Off: full travel, look around"
    />
  );
}

/**
 * Example presets. In free practice they show inline. With a case on they sit
 * below the levers / answer input, folded into a closed “Examples” disclosure,
 * so they never stand between the case card, the chart and the answer.
 */
export function PresetSlot({ caseOn, children }: { caseOn: boolean; children: ReactNode }) {
  if (!caseOn) return <div data-testid="preset-slot-practice">{children}</div>;
  return (
    <details data-testid="case-examples" className="mt-4 rounded-lg border border-line px-3 py-2">
      <summary className="min-h-9 cursor-pointer py-1.5 text-sm text-muted">
        Examples (free practice; picking one turns Case off)
      </summary>
      {children}
    </details>
  );
}


/**
 * Sticky “Hide” control inside an open disclosure. It pins to the bottom of the screen (above the
 * home indicator and Safari's toolbar, via the safe-area inset) for as long as the open section is
 * on screen, so it can be closed from wherever the reader is. Closing scrolls its header back into view.
 */
export function HideBar({ label, testId }: { label: string; testId?: string }) {
  return (
    <div
      data-testid={testId ? `${testId}-hide-bar` : "hide-bar"}
      className="pointer-events-none sticky bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-20 mt-2 flex justify-start"
    >
      <button
        type="button"
        data-testid={testId ? `${testId}-hide` : "hide-section"}
        onClick={(event) => collapseAndReveal(event.currentTarget)}
        className="pointer-events-auto min-h-10 rounded-full border border-line bg-raised/95 px-4 text-sm text-brass shadow-lg backdrop-blur"
      >
        ▴ {label}
      </button>
    </div>
  );
}

/**
 * One compact line pinned in the chart dock with the case target(s), band(s) and your live value(s),
 * so the goal stays on screen while you scroll the levers (Greeks, Book). See `dock-target.ts`.
 */
export function DockTarget({ parts, testId = "dock-target" }: { parts: readonly DockPart[]; testId?: string }) {
  if (!parts.length) return null;
  return (
    <p
      data-testid={testId}
      aria-label={dockLineText(parts)}
      className="mt-0.5 overflow-x-auto text-[11px] leading-5 whitespace-nowrap text-fg tabular-nums [scrollbar-width:none] md:text-sm"
    >
      <span aria-hidden="true">
        {parts.length === 1 ? <span className="text-brass">Target </span> : null}
        {parts.map((p, i) => (
          <span key={p.name + i} data-testid={`${testId}-part`}>
            {i > 0 ? <span className="text-muted"> | </span> : null}
            <span className="font-medium">{p.name}</span>{" "}
            <span className="text-muted">{p.band ?? "band hidden"}</span>
            <span className="text-muted">{parts.length === 1 ? " · now " : " · "}</span>
            <span className={p.state === "in" ? "text-brass" : ""}>{p.now}</span>
            {DOCK_MARK[p.state] ? (
              <span className={p.state === "in" ? "text-brass" : "text-muted"}>
                {DOCK_MARK[p.state]}
              </span>
            ) : null}
          </span>
        ))}
      </span>
    </p>
  );
}

