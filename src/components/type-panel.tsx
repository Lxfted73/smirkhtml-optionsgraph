import { useState, type FormEvent } from "react";
import type { IvMode } from "@/lib/type-mode";
import type { TypeStep } from "@/lib/page-type-steps";

export type TypeField = {
  key: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
};

export function ModeTabs({
  mode,
  onChange,
}: {
  mode: IvMode;
  onChange: (mode: IvMode) => void;
}) {
  return (
    <div className="mb-3 grid grid-cols-2 gap-1" role="tablist" aria-label="Input mode">
      {(["slide", "type"] as const).map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={mode === id}
          onClick={() => onChange(id)}
          className={
            "min-h-11 rounded-full border text-sm capitalize " +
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
        <div className="space-y-2">
          {fields.map((field) => (
            <label key={field.key} className="block text-sm text-fg">
              {field.label}
              <input
                value={drafts[field.key] ?? ""}
                onChange={(event) => onDraft(field.key, event.target.value)}
                inputMode="decimal"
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
  const text = raw.trim().replace(/[^0-9eE+.-]/g, "");
  const value = Number(text);
  if (text === "" || !Number.isFinite(value)) return "Enter a number, for example 25.";
  if (value < min || value > max) return `Stays between ${min} and ${max}.`;
  return value;
}
