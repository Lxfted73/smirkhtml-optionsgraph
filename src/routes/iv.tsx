import { useEffect, useState } from "react";
import { HeldList } from "@/components/type-panel";
import { HELD_FORMAT, heldForType, standardHeld } from "@/lib/type-held";
import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  CaseSwitch,
  ChartDock,
  Guide,
  IvPriceChart,
  PageShell,
  SliderField,
  num,
  pct,
} from "@/components/desk-ui";
import { IV_DAYS_OPEN, IV_HELD, ivRange, type PriceLevelId } from "@/lib/case-ranges";
import { ivWhy } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { useCaseUrl } from "@/lib/use-case-url";
import { ivCallPrice, ivCase, ivHeldFixed, ivInputs, ivMarketVol, ivPriceBand } from "@/lib/cases";
import { ivLiveCase, ivLiveStart } from "@/lib/case-live";
import { ivCaseStory } from "@/lib/case-stories";
import { typeChartLit } from "@/lib/chart-lit";
import { DELTA_MONEYNESS_PROXY_NOTE, MONEYNESS_ONE_LINER } from "@/lib/moneyness";
import { PriceMoneynessLink } from "@/components/moneyness-link";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { BLACK76_TERM, GreeksDeeperLink } from "@/components/deeper-notes";
import { useDeskStore } from "@/lib/desk-store";
import { forwardPrice } from "@/lib/black76";
import { appHref } from "@/lib/app-href";
import {
  ivGuessMessage,
  ivGuessMiss,
  modeFromSearch,
  searchWithMode,
  type IvMode,
} from "@/lib/iv-type";
import { ivSolveSteps, type IvStepInputs } from "@/lib/iv-steps";

export const Route = createFileRoute("/iv")({ component: ImpliedVolPage });

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

const TASK: Record<PriceLevelId, string> = {
  1: "One at-the-money call. Only vol moves. Days are held at 30. Match the model price to the market price.",
  2: "One at-the-money call. Only vol moves. Days are held at 30. The match window is tighter.",
  3: "One call. The strike is one of 90%, 100%, or 110% of the forward. Days vary by case. The hidden vol follows a mild, ordinary smile. Match the market price.",
  4: "One call. The strike is one of 90%, 95%, 100%, 105%, or 110% of the forward. Days vary by case. A rare but plausible hidden smile: ATM vol, slope, and convexity sit about 2 standard deviations from normal. Match the market price.",
  5: "One call. The strike is one of 90%, 95%, 100%, 105%, or 110% of the forward, over the widest vol range. Days vary by case. A rarer but plausible hidden smile: ATM vol, slope, and convexity sit about 3 standard deviations from normal. Match the market price.",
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
  const live = ivLiveCase(caseId);
  const quiz = caseOn ? live.quiz : ivCase(caseId);
  const hidden = caseOn ? live.input : ivInputs(caseId);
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
  const [vols, setVols] = useState<Record<number, number>>({});
  const [readyId, setReadyId] = useState<number | null>(null);
  const [practiceDays, setPracticeDays] = useState(quiz.days);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [history, setHistory] = useState<Record<number, Guess[]>>({});
  const [typeError, setTypeError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const days = caseOn ? quiz.days : practiceDays;
  const heldSpot = caseOn ? hidden.spot : IV_HELD.spot;
  const heldRate = caseOn ? hidden.ratePct : IV_HELD.ratePct;
  const heldDiv = caseOn ? hidden.divPct : IV_HELD.divPct;
  const liveForward = forwardPrice(
    heldSpot,
    heldRate / 100,
    heldDiv / 100,
    days / 365,
  );
  const liveStrike = (strikePct: number) => liveForward * (strikePct / 100);

  useCaseClamp(caseOn, [{ value: atmPct, range: volRange, set: setAtmPct }]);

  useEffect(() => {
    if (!caseOn) {
      setReadyId(null);
      setPracticeDays(ivCase(caseId).days);
      setDirty(false);
      return;
    }
    const start = ivLiveStart(caseId);
    const nextQuiz = ivLiveCase(caseId).quiz;
    applyIvLevers(start);
    const next: Record<number, number> = {};
    for (const r of nextQuiz.rows) next[r.strikePct] = start.atmPct;
    setVols(next);
    setReadyId(caseId);
    setHistory({});
    setDrafts({});
    setTypeError(null);
    setPracticeDays(nextQuiz.days);
    setDirty(false);
  }, [caseOn, caseId, applyIvLevers]);

  const row = quiz.rows[0];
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
    ivCallPrice(heldSpot, heldRate, heldDiv, atDays, strikePct, vol);

  function setVol(value: number) {
    setAtmPct(value);
    setVols((current) => ({ ...current, [row.strikePct]: value }));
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
    const message = ivGuessMessage(ivGuessMiss(parsed, trueVol, model, target.market), inside, {
      level,
      caseOn,
    });
    setHistory((current) => ({
      ...current,
      [strikePct]: [...(current[strikePct] ?? []), { vol: parsed, model, message, inside }],
    }));
    setAtmPct(parsed);
    setVols((current) => ({ ...current, [strikePct]: parsed }));
    setDirty(false);
    setTypeError(null);
  }

  const allInside = quiz.rows.every((r) => {
    if (typed) return lastGuess(r.strikePct)?.inside === true;
    const p = modelOf(r.strikePct);
    return p >= r.low && p <= r.high;
  });

  const guessCount = Object.values(history).reduce((n, list) => n + list.length, 0);
  const markerVol = typed ? lastGuess(row.strikePct)?.vol : volOf(row.strikePct);
  const pending = typed && !lastGuess(row.strikePct);
  const yours = pending ? row.low - 1 : typed ? lastGuess(row.strikePct)!.model : modelOf(row.strikePct);
  const markRows = [
    {
      label: `${row.strikePct}% call`,
      yours,
      low: row.low,
      high: row.high,
      format: (v: number) => num(v),
      yoursLabel: pending ? "—" : undefined,
    },
  ];
  const band = ivPriceBand(caseOn, row);
  const heldRow = { strikePct: row.strikePct, strike: liveStrike(row.strikePct) };
  const stepInputs: IvStepInputs = {
    forward: liveForward,
    strike: liveStrike(row.strikePct),
    days,
    ratePct: heldRate,
    market: row.market,
  };
  const inside = caseOn && allInside;
  const lit = typeChartLit({
    caseOn,
    typed,
    hasGuess: Boolean(lastGuess(row.strikePct)),
    dirty,
    inside,
  });
  const heldItems = ivHeldFixed(level, heldRow, liveForward, days).map((item) => {
    if (item.label === "S") return { ...item, value: String(heldSpot) };
    if (item.label === "r") return { ...item, value: `${heldRate}%` };
    if (item.label === "q") return { ...item, value: `${heldDiv}%` };
    return item;
  });

  return (
    <PageShell kicker="The vol the price implies" title="Implied vol" formula="C_model(σ) = C_mkt">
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
          scenario={ivCaseStory(caseId)}
          constraint={live.constraint.line}
          rows={markRows}
        />
      ) : null}
      <p className="mb-1 font-serif text-xl text-fg tabular-nums" data-testid="iv-days">
        {days} days to expiry
        <span className="ml-2 text-sm text-muted"> T = {days}/365</span>
      </p>
      <p className="mb-3 text-sm text-muted" data-testid="held-fixed">
        <span className="text-fg">Held fixed. </span>
        {heldItems.map((item, i) => (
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
        <ChartDock lit={lit} inside={inside} pulseKey={caseId}>
          <IvPriceChart
            market={row.market}
            band={band}
            volMin={volRange.min}
            volMax={volRange.max}
            strike={liveStrike(row.strikePct)}
            spot={heldSpot}
            ratePct={heldRate}
            divPct={heldDiv}
            days={days}
            volPct={markerVol}
          />
          <p className="mt-1 text-sm text-muted">
            Market {num(row.market)}
            {markerVol != null && !pending
              ? ` · model ${num(modelOf(row.strikePct, markerVol))} · vol ${pct(markerVol / 100)}`
              : " · type or slide a vol to see the model price"}
            {` · K ${num(liveStrike(row.strikePct))}`}
          </p>
        </ChartDock>
        {caseOn && allInside ? (
          <p className="mt-3 text-sm text-muted" data-testid="smile-handoff">
            Each strike has its own IV —{" "}
            <a className="text-brass underline" href={appHref("/smile", `case=${caseId}`)}>
              see Smile
            </a>
            .
          </p>
        ) : null}
        {typed ? (
          <div className="mt-3 space-y-3">
            <form
              className="rounded-card border border-line bg-surface p-3"
              onSubmit={(event) => {
                event.preventDefault();
                submitGuess(row.strikePct);
              }}
              aria-label={`Guess vol for the ${row.strikePct}% call`}
            >
              <p className="mb-2 text-sm text-fg">
                {row.strikePct}% call · market {num(row.market)}
              </p>
              {band ? (
                <p className="mb-2 text-sm text-muted" data-testid="iv-band">
                  Band {num(band.low)} to {num(band.high)}
                </p>
              ) : null}
              <HeldList
                vars={heldForType(
                  [
                    ...standardHeld({ spot: heldSpot, ratePct: heldRate, divPct: heldDiv, days }),
                    { key: "strike", label: "Strike", value: HELD_FORMAT.spot(Number(liveStrike(row.strikePct).toFixed(2))) },
                  ],
                  [],
                  ["vol"],
                )}
              />
              <div className="flex items-center gap-2">
                <input
                  value={drafts[row.strikePct] ?? ""}
                  onChange={(event) => {
                    setDrafts((current) => ({ ...current, [row.strikePct]: event.target.value }));
                    setDirty(true);
                    setTypeError(null);
                  }}
                  inputMode="decimal"
                  enterKeyHint="done"
                  autoComplete="off"
                  placeholder="Vol %"
                  aria-label={`Vol percent for the ${row.strikePct}% call`}
                  className="min-h-11 min-w-0 flex-1 rounded-card border border-line bg-bg px-3 text-base text-fg tabular-nums"
                />
                <button
                  type="submit"
                  className="min-h-11 rounded-full border border-line bg-raised px-4 text-sm text-fg"
                >
                  Submit
                </button>
              </div>
              {lastGuess(row.strikePct) ? (
                <p
                  className={
                    "mt-2 text-sm " + (lastGuess(row.strikePct)!.inside ? "text-brass" : "text-fg")
                  }
                >
                  {lastGuess(row.strikePct)!.message}
                </p>
              ) : (
                <p className="mt-2 text-sm text-muted">Commit a vol, then see how far off you were.</p>
              )}
              {(history[row.strikePct] ?? []).length ? (
                <ol className="mt-2 space-y-1 text-xs text-muted">
                  {(history[row.strikePct] ?? []).map((g, i) => (
                    <li key={`${g.vol}-${i}`} className="tabular-nums">
                      {g.vol}% · {g.message}
                    </li>
                  ))}
                </ol>
              ) : null}
            </form>
            <p className="text-sm text-muted" data-testid="guess-count">
              {guessCount === 1 ? "1 guess" : `${guessCount} guesses`}
            </p>
            {typeError ? <p className="text-sm text-fg">{typeError}</p> : null}
            <IvSolveStepsPanel inputs={stepInputs} />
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
          "This page asks: given one option’s market price, what vol makes the model price match it? The Smile page is the next step: how that vol changes across strikes.",
          "Market is the option price you are shown — what someone would pay for it now. In this app that price is synthetic, printed from a hidden vol you are not told. Model is the Black-76 formula: it takes the forward, the strike, days, the rate, and a vol you choose, and works out what the call should cost. Everything in the model is known except vol. The vol that makes the model equal the market is the implied vol.",
          "On the graph, the dashed flat line is the market price, and the rising curve is the model price at each vol. The point where they cross is the answer. In Slide mode you move the vol lever until they meet. In Type mode you commit a vol first, then see how far off you were.",
        ]}
        steps={[
          "The horizontal axis is vol, in percent. The vertical axis is the call price, in dollars. The gold curve is the model price C_model(σ) at every vol.",
          "The dashed line is the market price C_mkt. The vertical gold line is your vol. Where the curve meets the dashed line is the implied vol. In Type mode that line appears only after you submit a guess.",
          "The shaded strip is the case band, shown in both Slide and Type mode whenever a case is on, at every level. Move or type vol until the model price sits in the strip.",
          "The same market price implies a lower vol when there are more days to expiry, because the option’s value grows with σ√T. Days are held at 30 on L1 and L2, and vary by case from L3 up. With the case off you can move days yourself to see that trade-off.",
          "Each strike has its own IV. After you are inside, a link hands off to the Smile page, which is about the curve across strikes.",
        ]}
        terms={[
          BLACK76_TERM,
          {
            term: "At, in, and out of the money",
            def: MONEYNESS_ONE_LINER,
            after: (
              <>
                {" "}
                <PriceMoneynessLink />
              </>
            ),
          },
          {
            term: "Delta as a moneyness proxy",
            def: DELTA_MONEYNESS_PROXY_NOTE,
          },
          {
            term: "Implied vol",
            def: "The σ that makes C_model(σ) equal the market price C_mkt. It is the price, written in vol units. Nobody observes it directly, and there is no closed form; it is solved numerically.",
          },
          {
            term: "Market",
            def: "The option price you are shown: what someone would pay for it now. In this app it is a synthetic price printed from a hidden true vol.",
          },
          {
            term: "Model",
            def: "The Black-76 call C_model, computed from F, K, T, r and the vol you choose. Change vol until the model price equals the market price.",
          },
          {
            term: "Time to expiry T",
            def: "The tenor (from Forward): days until the option expires, as a fraction of a year (days ÷ 365). The same price needs less vol when T is larger, because a move of σ over a year shrinks to about σ√T over the option’s life.",
          },
        ]}
        afterDefinitions={<GreeksDeeperLink />}
        equations={PAGE_EQUATIONS.iv}
      />
    </PageShell>
  );
}

function IvSolveStepsPanel({ inputs }: { inputs: IvStepInputs }) {
  const [open, setOpen] = useState(false);
  const steps = ivSolveSteps(inputs);
  return (
    <div data-testid="iv-steps">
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
