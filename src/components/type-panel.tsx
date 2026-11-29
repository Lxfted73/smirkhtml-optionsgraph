import { useState, type FormEvent } from "react";
import { heldLine, type HeldVar } from "@/lib/type-held";
import type { IvMode } from "@/lib/type-mode";
import type { TypeStep } from "@/lib/page-type-steps";

export type TypeField = {
  key: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  /** Answer can be negative: use the text keyboard (iPhone's decimal pad has no minus key). */
  signed?: boolean;
};

export function ModeTabs({
  mode,
  onChange,
  compact = false,
}: {
  mode: IvMode;
  onChange: (mode: IvMode) => void;
  /** Phone: 36px tabs and less space under them (Delta, to keep levers in view under the dock). */
  compact?: boolean;
}) {
  return (
    <div className={(compact ? "mb-2" : "mb-3") + " grid grid-cols-2 gap-1"} role="tablist" aria-label="Input mode">
      {(["slide", "type"] as const).map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={mode === id}
          onClick={() => onChange(id)}
          className={
            (compact ? "min-h-9 md:min-h-11 " : "min-h-11 ") +
            "rounded-full border text-sm capitalize " +
            (mode === id ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
          }
        >
          {id === "slide" ? "Slide" : "Type"}
        </button>
      ))}
    </div>
  );
}

export function TypePanel({
  fields,
  drafts,
  onDraft,
  onSubmit,
  error,
  latest,
  history,
  band,
  steps,
  held,
}: {
  fields: TypeField[];
  drafts: Record<string, string>;
  onDraft: (key: string, value: string) => void;
  onSubmit: () => void;
  error: string | null;
  latest?: { message: string; inside: boolean };
  history: { message: string; summary: string }[];
  band?: { text: string };
  steps: TypeStep[];
  /** Inputs the case holds (never the typed or solved value), shown by the answer input. */
  held?: HeldVar[];
}) {
  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }
  return (
    <div className="mt-3 space-y-3">
      <form className="rounded-card border border-line bg-surface p-3" onSubmit={submit}>
        {band ? (
          <p className="mb-2 text-sm text-muted" data-testid="type-band">
            {band.text}
          </p>
        ) : null}
        <HeldList vars={held} />
        <div className="space-y-2">
          {fields.map((field) => (
            <label key={field.key} className="block text-sm text-fg">
              {field.label}
              <input
                value={drafts[field.key] ?? ""}
                onChange={(event) => onDraft(field.key, event.target.value)}
                inputMode={field.signed ? "text" : "decimal"}
                enterKeyHint="done"
                autoComplete="off"
                placeholder={field.suffix ? `${field.label} ${field.suffix}` : field.label}
                aria-label={field.label}
                className="mt-1 block min-h-11 w-full rounded-card border border-line bg-bg px-3 text-base text-fg tabular-nums"
              />
            </label>
          ))}
        </div>
        <button
          type="submit"
          className="mt-3 min-h-11 rounded-full border border-line bg-raised px-4 text-sm text-fg"
        >
          Submit
        </button>
        {latest ? (
          <p className={"mt-2 text-sm " + (latest.inside ? "text-brass" : "text-fg")}>{latest.message}</p>
        ) : (
          <p className="mt-2 text-sm text-muted">Commit a guess, then see how far off you were.</p>
        )}
        {history.length ? (
          <ol className="mt-2 space-y-1 text-xs text-muted">
            {history.map((item, i) => (
              <li key={`${item.summary}-${i}`} className="tabular-nums">
                {item.summary} · {item.message}
              </li>
            ))}
          </ol>
        ) : null}
        {error ? <p className="mt-2 text-sm text-fg">{error}</p> : null}
        <p className="mt-2 text-sm text-muted" data-testid="guess-count">
          {history.length === 1 ? "1 guess" : `${history.length} guesses`}
        </p>
      </form>
      <ShowSteps steps={steps} />
    </div>
  );
}

export function ShowSteps({ steps }: { steps: TypeStep[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div data-testid="type-steps">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="min-h-11 rounded-full border border-line bg-raised px-4 text-sm text-fg"
      >
        {open ? "Hide steps" : "Show steps"}
      </button>
      {open ? (
        <ol className="mt-3 list-none space-y-3 rounded-card border border-line bg-surface p-3">
          {steps.map((step) => (
            <li key={step.title}>
              <p className="text-sm text-fg">{step.title}</p>
              <p className="mt-1 text-sm text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

export function parseTypedNumber(raw: string, min: number, max: number): number | string {
  // Accept the typographic minus (−) and en dash that phone keyboards insert, as a minus sign.
  const text = raw.trim().replace(/[−–]/g, "-").replace(/[^0-9eE+.-]/g, "");
  const value = Number(text);
  if (text === "" || !Number.isFinite(value)) return "Enter a number, for example 25.";
  if (value < min || value > max) return `Stays between ${min} and ${max}.`;
  return value;
}

/** Compact “Held: Spot 100 · Rate 4.00%/yr …” line for Type mode; wraps between items on 402px. */
export function HeldList({ vars }: { vars?: HeldVar[] }) {
  if (!vars || vars.length === 0) return null;
  return (
    <p className="mb-2 text-xs leading-snug text-muted md:text-sm" data-testid="type-held" aria-label={heldLine(vars)}>
      <span className="text-fg">Held:</span>{" "}
      {vars.map((v, i) => (
        <span key={v.key} className="whitespace-nowrap" data-held-key={v.key}>
          {v.label} <span className="tabular-nums text-fg">{v.value}</span>
          {i < vars.length - 1 ? " · " : ""}
        </span>
      ))}
    </p>
  );
}
