import { useCallback, useEffect, useState } from "react";
import { modeFromSearch, searchWithMode, type IvMode } from "./type-mode.ts";

/** Hydrate Slide/Type from the URL, then keep ?mode=type in sync. */
export function useTypeMode(): { mode: IvMode; setMode: (mode: IvMode) => void; typed: boolean } {
  const [mode, setMode] = useState<IvMode | null>(null);
  const resolved: IvMode = mode ?? "slide";
  useEffect(() => {
    if (mode == null) {
      setMode(modeFromSearch(window.location.search));
      return;
    }
    const next = searchWithMode(window.location.search, mode);
    if (next !== window.location.search) {
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${next}${window.location.hash}`,
      );
    }
  }, [mode]);
  return { mode: resolved, setMode, typed: resolved === "type" };
}

export type TypedGuess = { message: string; summary: string; inside: boolean };

export function useTypedGuess() {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<TypedGuess[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const onDraft = (key: string, value: string) => {
    setDrafts((current) => ({ ...current, [key]: value }));
    setError(null);
    setDirty(true);
  };
  const reset = useCallback(() => {
    setDrafts({});
    setHistory([]);
    setError(null);
    setDirty(false);
  }, []);
  const push = (guess: TypedGuess) => {
    setHistory((current) => [...current, guess]);
    setDirty(false);
  };
  return {
    drafts,
    onDraft,
    history,
    push,
    error,
    setError,
    reset,
    dirty,
    pending: history.length === 0,
    latest: history.length ? history[history.length - 1] : undefined,
  };
}
