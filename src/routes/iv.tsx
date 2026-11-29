import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  CaseSwitch,
  ChartDock,
  Guide,
  IvPriceChart,
  IvSmileChart,
  PageShell,
  SliderField,
  num,
  pct,
} from "@/components/desk-ui";
import { IV_DAYS_OPEN, IV_HELD, ivRange, type PriceLevelId } from "@/lib/case-ranges";
import { ivWhy } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { useCaseUrl } from "@/lib/use-case-url";
import { ivCallPrice, ivCase, ivHeldFixed, ivInputs, ivMarketVol } from "@/lib/cases";
import { ivStart } from "@/lib/case-starts";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { useDeskStore } from "@/lib/desk-store";
import { forwardPrice, smileVol } from "@/lib/black76";
import {
  ivGuessMessage,
  ivGuessMiss,
  modeFromSearch,
  searchWithMode,
  type IvMode,
} from "@/lib/iv-type";

export const Route = createFileRoute("/iv")({ component: ImpliedVolPage });

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

const TASK: Record<PriceLevelId, string> = {
  1: "One at-the-money call. Only vol moves. Days are held at 30. Match the model price to the market price.",
  2: "One at-the-money call. Only vol moves. Days are held at 30. The match window is tighter.",
  3: "Three strikes, 90%, 100%, and 110% of the forward. Days vary by case. The hidden vols follow a smile. Match each market price. A mild, ordinary smile.",
  4: "Five strikes. Days vary by case. A rare but plausible smile: ATM vol, slope, and convexity sit about 2 standard deviations from normal. Match each market price.",
  5: "Five strikes over the widest vol range. Days vary by case. A rarer but plausible smile: ATM vol, slope, and convexity sit about 3 standard deviations from normal. Match each market price.",
};

type Guess = { vol: number; model: number; message: string; inside: boolean };

function ImpliedVolPage() {
  const caseId = useDeskStore((s) => s.ivCase);
  const reroll = useDeskStore((s) => s.rerollIv);
  const setCaseNumber = useDeskStore((s) => s.setIvCase);
  const atmPct = useDeskStore((s) => s.atmPct);
  const setAtmPct = useDeskStore((s) => s.setAtmPct);
  const applyIvLevers = useDeskStore((s) => s.applyIvLevers);
  const caseOn = useDeskStore((s) => s.caseOn.iv);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  const quiz = ivCase(caseId);
  const hidden = ivInputs(caseId);
  const level = quiz.level;
  useCaseUrl(caseId, setCaseNumber, caseOn);

  const [mode, setMode] = useState<IvMode | null>(null);
  const resolvedMode: IvMode = mode ?? "slide";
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

  const volRange = ivRange(level, "vol", caseOn);
  const [active, setActive] = useState(quiz.rows[0]?.strikePct ?? 100);
  const [vols, setVols] = useState<Record<number, number>>({});
  const [readyId, setReadyId] = useState<number | null>(null);
  const [practiceDays, setPracticeDays] = useState(quiz.days);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [history, setHistory] = useState<Record<number, Guess[]>>({});
  const [typeError, setTypeError] = useState<string | null>(null);

  const days = caseOn ? quiz.days : practiceDays;
  const liveForward = forwardPrice(
    IV_HELD.spot,
    IV_HELD.ratePct / 100,
    IV_HELD.divPct / 100,
    days / 365,
  );
  const liveStrike = (strikePct: number) => liveForward * (strikePct / 100);

  useCaseClamp(caseOn, [{ value: atmPct, range: volRange, set: setAtmPct }]);

  useEffect(() => {
    if (!caseOn) {
      setReadyId(null);
      setPracticeDays(ivCase(caseId).days);
      return;
    }
    const start = ivStart(caseId);
    const nextQuiz = ivCase(caseId);
    applyIvLevers(start);
    const next: Record<number, number> = {};
    for (const r of nextQuiz.rows) next[r.strikePct] = start.atmPct;
    setVols(next);
    setActive(nextQuiz.rows[0]?.strikePct ?? 100);
    setReadyId(caseId);
    setHistory({});
    setDrafts({});
    setTypeError(null);
    setPracticeDays(nextQuiz.days);
  }, [caseOn, caseId, applyIvLevers]);

  const row = quiz.rows.find((r) => r.strikePct === active) ?? quiz.rows[0];
  const lastGuess = (strikePct: number) => {
    const list = history[strikePct];
    return list && list.length ? list[list.length - 1] : undefined;
  };
  const typed = resolvedMode === "type";
  const volOf = (strikePct: number) => {
    if (typed) return lastGuess(strikePct)?.vol ?? atmPct;
    return vols[strikePct] ?? atmPct;
  };
  const modelOf = (strikePct: number, vol = volOf(strikePct), atDays = days) =>
    ivCallPrice(IV_HELD.spot, IV_HELD.ratePct, IV_HELD.divPct, atDays, strikePct, vol);

  function setVol(value: number) {
    setAtmPct(value);
    setVols((current) => ({ ...current, [active]: value }));
  }

  function pickStrike(strikePct: number) {
    setActive(strikePct);
    const v = typed ? lastGuess(strikePct)?.vol : vols[strikePct];
    if (v != null) setAtmPct(v);
    setTypeError(null);
  }

  function submitGuess(strikePct: number) {
    const raw = (drafts[strikePct] ?? "").trim().replace(/[^0-9eE+.-]/g, "");
    const parsed = Number(raw);
    if (raw === "" || !Number.isFinite(parsed)) {
      setTypeError("Enter a vol in percent, for example 25.");
      return;
    }
    if (parsed < volRange.min || parsed > volRange.max) {
      setTypeError(`Vol stays between ${volRange.min} and ${volRange.max}.`);
      return;
    }
    const model = modelOf(strikePct, parsed, days);
    const target = quiz.rows.find((r) => r.strikePct === strikePct) ?? row;
    const trueVol = ivMarketVol(hidden, strikePct);
    const inside = caseOn && model >= target.low && model <= target.high;
    const message = caseOn
      ? ivGuessMessage(ivGuessMiss(parsed, trueVol, model, target.market), inside)
      : `Model ${num(model)} vs market ${num(target.market)}.`;
    setHistory((current) => ({
      ...current,
      [strikePct]: [...(current[strikePct] ?? []), { vol: parsed, model, message, inside }],
    }));
    setAtmPct(parsed);
    setVols((current) => ({ ...current, [strikePct]: parsed }));
    setTypeError(null);
    setActive(strikePct);
  }

  const smilePoints = quiz.rows
    .filter((r) => !typed || lastGuess(r.strikePct))
    .map((r) => {
      const guess = lastGuess(r.strikePct);
      const price = typed && guess ? guess.model : modelOf(r.strikePct);
      return {
        strikePct: r.strikePct,
        volPct: volOf(r.strikePct),
        inside: price >= r.low && price <= r.high,
      };
    });
  const allInside = quiz.rows.every((r) => {
    if (typed) return lastGuess(r.strikePct)?.inside === true;
    const p = modelOf(r.strikePct);
    return p >= r.low && p <= r.high;
  });
  const smileCurve = useMemo(() => {
    if (!allInside || quiz.rows.length < 2) return undefined;
    const out = [];
    for (let pctPt = 80; pctPt <= 120; pctPt += 2) {
      const k = Math.log(pctPt / 100);
      out.push({
        strikePct: pctPt,
        volPct: smileVol(k, hidden.atmPct / 100, hidden.slope, hidden.convexity) * 100,
      });
    }
    return out;
  }, [allInside, quiz.rows.length, hidden.atmPct, hidden.slope, hidden.convexity]);

  const guessCount = Object.values(history).reduce((n, list) => n + list.length, 0);
  const markerVol = typed ? lastGuess(active)?.vol : volOf(active);
  const markRows = quiz.rows.map((r) => {
    const guess = lastGuess(r.strikePct);
    const pending = typed && !guess;
    const yours = pending ? r.low - 1 : typed ? guess!.model : modelOf(r.strikePct);
    return {
      label: `${r.strikePct}% call`,
      yours,
      low: r.low,
      high: r.high,
      format: (v: number) => (pending ? "—" : num(v)),
    };
  });

  const heldRow = { strikePct: row.strikePct, strike: liveStrike(row.strikePct) };

  return (
    <PageShell kicker="The vol the price implies" title="Implied vol" formula="C(σ) = Cmkt">
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("iv", !caseOn)} />
      </div>
      {caseOn ? (
        <div className="mb-3 grid grid-cols-5 gap-1">
          {LEVELS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => reroll(id)}
              className={
                "min-h-11 rounded-full border text-sm " +
                (id === level ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
              }
            >
              {id}0k
            </button>
          ))}
        </div>
      ) : null}
      {caseOn && readyId === caseId ? (
        <CaseMark
          caseId={caseId}
          onNew={() => reroll(level)}
          onEnter={setCaseNumber}
          task={TASK[level]}
          rows={markRows}
        />
      ) : null}
      <p className="mb-1 font-serif text-xl text-fg tabular-nums" data-testid="iv-days">
        {days} days to expiry
        <span className="ml-2 text-sm text-muted"> T = {days}/365</span>
      </p>
      <p className="mb-3 text-sm text-muted" data-testid="held-fixed">
        <span className="text-fg">Held fixed. </span>
        {ivHeldFixed(level, heldRow, liveForward, days).map((item, i) => (
          <span key={item.label}>
            {i ? " · " : null}
            {item.label} {item.value}
          </span>
        ))}
      </p>
      <div className="mb-3 grid grid-cols-2 gap-1" role="tablist" aria-label="Vol input mode">
        {(["slide", "type"] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={resolvedMode === id}
            onClick={() => setMode(id)}
            className={
              "min-h-11 rounded-full border text-sm capitalize " +
              (resolvedMode === id ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
            }
          >
            {id === "slide" ? "Slide" : "Type"}
          </button>
        ))}
      </div>
      <div>
        <ChartDock>
          <IvPriceChart
            market={row.market}
            band={caseOn ? { low: row.low, high: row.high } : undefined}
            volMin={volRange.min}
            volMax={volRange.max}
            strike={liveStrike(row.strikePct)}
            spot={IV_HELD.spot}
            ratePct={IV_HELD.ratePct}
            divPct={IV_HELD.divPct}
            days={days}
            volPct={markerVol}
          />
          <p className="mt-1 text-sm text-muted">
            Market {num(row.market)}
            {markerVol != null && !(typed && !lastGuess(active))
              ? ` · model ${num(modelOf(row.strikePct, markerVol))} · vol ${pct(markerVol / 100)}`
              : " · type or slide a vol to see the model price"}
            {` · K ${num(liveStrike(row.strikePct))}`}
          </p>
        </ChartDock>
        {quiz.rows.length > 1 ? (
          <div className="mt-3">
            <p className="mb-2 text-sm text-muted">
              Pick a strike and match that call. Solved IVs plot the smile.
              {allInside ? " The gold curve is σ(k) = σATM + α·k + β·k²." : ""}
            </p>
            <div className="mb-2 flex flex-wrap gap-2">
              {quiz.rows.map((r) => {
                const on = r.strikePct === active;
                const guess = lastGuess(r.strikePct);
                const inside = typed
                  ? guess?.inside === true
                  : (() => {
                      const p = modelOf(r.strikePct);
                      return p >= r.low && p <= r.high;
                    })();
                return (
                  <button
                    key={r.strikePct}
                    type="button"
                    onClick={() => pickStrike(r.strikePct)}
                    className={
                      "min-h-11 rounded-full border px-3 text-sm " +
                      (on
                        ? "border-brass bg-brass text-bg"
                        : inside
                          ? "border-brass bg-raised text-fg"
                          : "border-line bg-raised text-fg")
                    }
                  >
                    {r.strikePct}%{inside ? " ✓" : ""}
                  </button>
                );
              })}
            </div>
            <IvSmileChart points={smilePoints} curve={smileCurve} />
          </div>
        ) : null}
        {typed ? (
          <div className="mt-3 space-y-3">
            {(quiz.rows.length > 1 ? quiz.rows : [row]).map((r) => {
              const guesses = history[r.strikePct] ?? [];
              const latest = guesses[guesses.length - 1];
              return (
                <form
                  key={r.strikePct}
                  className="rounded-card border border-line bg-surface p-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitGuess(r.strikePct);
                  }}
                  aria-label={`Guess vol for the ${r.strikePct}% call`}
                >
                  <p className="mb-2 text-sm text-fg">
                    {r.strikePct}% call · market {num(r.market)}
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      value={drafts[r.strikePct] ?? ""}
                      onChange={(event) => {
                        setDrafts((current) => ({ ...current, [r.strikePct]: event.target.value }));
                        setTypeError(null);
                      }}
                      inputMode="decimal"
                      enterKeyHint="done"
                      autoComplete="off"
                      placeholder="Vol %"
                      aria-label={`Vol percent for the ${r.strikePct}% call`}
                      className="min-h-11 min-w-0 flex-1 rounded-card border border-line bg-bg px-3 text-base text-fg tabular-nums"
                    />
                    <button
                      type="submit"
                      className="min-h-11 rounded-full border border-line bg-raised px-4 text-sm text-fg"
                    >
                      Submit
                    </button>
                  </div>
                  {latest ? (
                    <p className={"mt-2 text-sm " + (latest.inside ? "text-brass" : "text-fg")}>
                      {latest.message}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-muted">Commit a vol, then see how far off you were.</p>
                  )}
                  {guesses.length ? (
                    <ol className="mt-2 space-y-1 text-xs text-muted">
                      {guesses.map((g, i) => (
                        <li key={`${g.vol}-${i}`} className="tabular-nums">
                          {g.vol}% · {g.message}
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </form>
              );
            })}
            <p className="text-sm text-muted" data-testid="guess-count">
              {guessCount === 1 ? "1 guess" : `${guessCount} guesses`}
            </p>
            {typeError ? <p className="text-sm text-fg">{typeError}</p> : null}
          </div>
        ) : (
          <SliderField
            label="Vol"
            definition="vol"
            reason={caseOn ? ivWhy(level) : undefined}
            value={volOf(row.strikePct)}
            min={volRange.min}
            max={volRange.max}
            step={0.5}
            display={pct(volOf(row.strikePct) / 100)}
            onChange={setVol}
          />
        )}
        {caseOn ? null : (
          <SliderField
            label="Days"
            definition="days"
            hint="The same market price implies a lower vol when there are more days left, because price grows with σ√T."
            value={practiceDays}
            min={IV_DAYS_OPEN.min}
            max={IV_DAYS_OPEN.max}
            step={1}
            display={`${practiceDays}d`}
            onChange={setPracticeDays}
          />
        )}
      </div>
      <Guide
        purpose={[
          "This page finds implied volatility: the vol that makes Black-76 reproduce a market call price. The market price is printed from a hidden true vol (you do not see that number). In Slide mode you move the vol lever until the model price meets the market price. In Type mode you commit a vol first, then see how far off you were.",
          "It matters because traders quote options in vol, not in dollars. One number like 25% can be compared across strikes, expiries, and stocks. When several strikes are quoted, the implied vols you find are points on the smile, the same curve the Smile page writes as σ(k) = σATM + α·k + β·k².",
        ]}
        steps={[
          "The horizontal axis is vol, in percent. The vertical axis is the call price, in dollars. The gold curve is the model price C(σ) at every vol.",
          "The dashed line is the market price. The vertical gold line is your vol. Where the curve meets the dashed line is the implied vol. In Type mode that line appears only after you submit a guess.",
          "The shaded strip is the case band. Move or type vol until the model price sits in the strip.",
          "The same market price implies a lower vol when there are more days to expiry, because the option's value grows with σ√T. Days are held at 30 on L1 and L2, and vary by case from L3 up. With the case off you can move days yourself to see that trade-off.",
          "At harder levels you get several strikes. Pick one, match its price, then the next. Your IVs plot as points against strike. When every strike is inside, the gold smile σ(k) appears so you can see what you traced.",
        ]}
        terms={[
          {
            term: "Implied vol",
            def: "The σ that makes C(σ) equal the market price. It is the price, written in vol units. Nobody observes it directly.",
          },
          {
            term: "Market price",
            def: "The call price the case printed from a hidden true vol. You match it; you are not told the vol that made it.",
          },
          {
            term: "Time to expiry T",
            def: "Days until the option expires, as a fraction of a year (days ÷ 365). The same price needs less vol when T is larger, because a move of σ over a year shrinks to about σ√T over the option's life.",
          },
          {
            term: "Smile points",
            def: "At several strikes, each implied vol is one point. Together they form the smile σ(k) = σATM + α·k + β·k².",
          },
        ]}
        equations={PAGE_EQUATIONS.iv}
      />
    </PageShell>
  );
}
