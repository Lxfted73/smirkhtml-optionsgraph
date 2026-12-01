import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  ChartDock,
  Guide,
  CaseSwitch,
  PageShell,
  SliderField,
  SmileChart,
  pct,
  useDeskModel,
} from "@/components/desk-ui";
import { SMILE_OPEN, type PriceLevelId, type Range, type SmileLeverKey } from "@/lib/case-ranges";
import { useCaseUrl } from "@/lib/use-case-url";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { smileLiveCase, smileLiveStart } from "@/lib/case-live";
import { smileCaseStory } from "@/lib/case-stories";
import { typeChartLit } from "@/lib/chart-lit";
import { LOG_MONEYNESS_ONE_LINER, MONEYNESS_ONE_LINER } from "@/lib/moneyness";
import { PriceMoneynessLink } from "@/components/moneyness-link";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { BLACK76_TERM, GreeksDeeperLink } from "@/components/deeper-notes";
import { useDeskStore } from "@/lib/desk-store";
import { ModeTabs, TypePanel, parseTypedNumber } from "@/components/type-panel";
import { HELD_FORMAT, heldForType, standardHeld } from "@/lib/type-held";
import { useTypeMode, useTypedGuess } from "@/lib/use-type-mode";
import { missToBand, typeOutputMessage } from "@/lib/type-mode";
import { smileTypeSteps } from "@/lib/page-type-steps";
import { deltaSnapTargets } from "@/lib/delta-snap";
import {
  SMILE_ASK_LABEL,
  SMILE_KNOB_STEP,
  priciestInVol,
  smileLesson,
  smileLessonWhy,
  smileTaskLine,
  smileWingQuotes,
  smileWingReads,
  type SmileAsk,
} from "@/lib/smile-lesson";
import {
  SMILE_STAGE_LINE,
  smileCaseStacks,
  smileGoalMarkers,
  smileGoalWhy,
  smileProgress,
  smileStage,
} from "@/lib/smile-progress";
import { SMILE_SHAPES } from "@/lib/smile-shapes";
import {
  MAX_SMILE_GHOSTS,
  pinSmileCurve,
  smileGhostLabel,
  type SmileGhost,
} from "@/lib/smile-compare";

export const Route = createFileRoute("/smile")({ component: SmilePage });

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

/** Ticks on the strike axis, named as on Delta. 50Δ is left off: it sits next to ATM. */
const TICK_IDS = ["call-90", "call-75", "atm", "call-25", "call-10"];

/** Vol differences read as vol points: +3.40 pts. */
function pts(value: number): string {
  const v = value * 100;
  return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)} pts`;
}

const FORMAT: Record<SmileAsk, (v: number) => string> = {
  atm: (v) => pct(v, 2),
  putVol: (v) => pct(v, 2),
  putOver: pts,
  rr: pts,
  bf: pts,
};

function SmilePage() {
  const model = useDeskModel();
  const caseId = useDeskStore((s) => s.smileCase);
  const reroll = useDeskStore((s) => s.rerollSmile);
  const setCaseNumber = useDeskStore((s) => s.setSmileCase);
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const convexity = useDeskStore((s) => s.convexity);
  const days = useDeskStore((s) => s.days);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const setAtmPct = useDeskStore((s) => s.setAtmPct);
  const setSlope = useDeskStore((s) => s.setSlope);
  const setConvexity = useDeskStore((s) => s.setConvexity);
  const setDays = useDeskStore((s) => s.setDays);
  const applySmileLevers = useDeskStore((s) => s.applySmileLevers);
  const liveCase = smileLiveCase(caseId);
  const target = liveCase.quiz;
  const level = target.level as PriceLevelId;
  const now = smileWingReads(atmPct, slope, convexity, days);
  const startLevers = useMemo(() => smileLiveStart(caseId), [caseId]);
  const startReads = useMemo(
    () =>
      smileWingReads(
        startLevers.atmPct,
        startLevers.slope,
        startLevers.convexity,
        startLevers.days,
      ),
    [startLevers],
  );
  const caseOn = useDeskStore((s) => s.caseOn.smile);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  useCaseUrl(caseId, setCaseNumber, caseOn);
  const { mode, setMode, typed } = useTypeMode();
  const guess = useTypedGuess();
  useEffect(() => {
    guess.reset();
  }, [caseOn, caseId, guess.reset]);

  // Case on: only the knobs this case frees move; the rest sit at the case locks.
  const heldByCase = (key: SmileLeverKey) => caseOn && !liveCase.free[key];
  const range = (key: SmileLeverKey): Range =>
    caseOn ? (liveCase.free[key] ?? SMILE_OPEN[key]) : SMILE_OPEN[key];
  const why = (key: SmileLeverKey) =>
    caseOn ? smileLessonWhy(level, key, target.locks) : undefined;
  const volRange = range("vol");
  const slopeRange = range("slope");
  const convexityRange = range("convexity");
  const daysRange = range("days");
  useCaseClamp(caseOn, [
    { value: atmPct, range: volRange, set: setAtmPct },
    { value: slope, range: slopeRange, set: setSlope },
    { value: convexity, range: convexityRange, set: setConvexity },
    { value: days, range: daysRange, set: setDays },
  ]);

  useEffect(() => {
    if (!caseOn) return;
    applySmileLevers(smileLiveStart(caseId));
  }, [caseOn, caseId, applySmileLevers]);

  // Compare: free practice only, cleared while a case is on so it cannot give the target away.
  const [ghosts, setGhosts] = useState<SmileGhost[]>([]);
  const [pinSeq, setPinSeq] = useState(1);
  useEffect(() => {
    if (caseOn) setGhosts([]);
  }, [caseOn]);
  const liveParams = { atmPct, slope, convexity };
  const labeledGhosts = ghosts.map((g) => ({
    id: g.id,
    iv: g.iv,
    label: smileGhostLabel(g.params, liveParams),
  }));

  const typeFields = [
    !heldByCase("vol")
      ? { key: "vol", label: "ATM vol %", min: volRange.min, max: volRange.max, suffix: "%" }
      : null,
    !heldByCase("slope")
      ? { key: "slope", label: "Skew α", min: slopeRange.min, max: slopeRange.max }
      : null,
    !heldByCase("convexity")
      ? { key: "convexity", label: "Curvature β", min: convexityRange.min, max: convexityRange.max }
      : null,
    !caseOn
      ? { key: "days", label: "Days", min: daysRange.min, max: daysRange.max, suffix: "d" }
      : null,
  ].filter((field): field is NonNullable<typeof field> => Boolean(field));

  function submitSmileGuess() {
    const next = { atmPct, slope, convexity, days };
    for (const field of typeFields) {
      const parsed = parseTypedNumber(guess.drafts[field.key] ?? "", field.min, field.max);
      if (typeof parsed === "string") {
        guess.setError(parsed);
        return;
      }
      if (field.key === "vol") next.atmPct = parsed;
      else if (field.key === "slope") next.slope = parsed;
      else if (field.key === "convexity") next.convexity = parsed;
      else if (field.key === "days") next.days = parsed;
    }
    applySmileLevers(next);
    const live = smileWingReads(next.atmPct, next.slope, next.convexity, next.days);
    if (!caseOn) {
      guess.push({
        message: `ATM ${pct(live.atm)} · risk reversal ${pts(live.rr)} · butterfly ${pts(live.bf)}.`,
        summary: pct(live.atm),
        inside: false,
      });
      return;
    }
    const rows = target.rows.map((key) => {
      const value = live[key];
      const edge = missToBand(value, target[key].low, target[key].high);
      return { key, value, ...edge };
    });
    const inside = rows.every((row) => row.inside);
    const worst = rows.reduce((a, b) => (Math.abs(b.miss) > Math.abs(a.miss) ? b : a));
    guess.push({
      message: typeOutputMessage(
        worst.miss,
        inside,
        { level, caseOn },
        { unit: "in vol", digits: 3, aLot: 0.05, aBit: 0.01 },
      ),
      summary: rows.map((row) => FORMAT[row.key](row.value)).join(" · "),
      inside,
    });
  }

  const typeSteps = smileTypeSteps({
    days: caseOn ? target.locks.days : undefined,
    atmPct: heldByCase("vol") ? atmPct : undefined,
    slope: heldByCase("slope") ? slope : undefined,
    convexity: heldByCase("convexity") ? convexity : undefined,
    free: typeFields.map((field) => field.label),
  });

  const allInside =
    caseOn &&
    target.rows.every((key) => now[key] >= target[key].low && now[key] <= target[key].high);
  const inside = typed ? Boolean(guess.latest?.inside) : allInside;
  const lit = typeChartLit({ caseOn, typed, hasGuess: !guess.pending, dirty: guess.dirty, inside });

  const snapInput = {
    forward: model.forward,
    time: model.time,
    atm: atmPct / 100,
    slope,
    convexity,
  };
  const ticks = useMemo(
    () =>
      deltaSnapTargets(snapInput)
        .filter((t) => TICK_IDS.includes(t.id) && t.probePct >= 70 && t.probePct <= 130)
        .map((t) => ({ strike: t.strike, label: t.tick, name: t.label })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [model.forward, model.time, atmPct, slope, convexity],
  );
  const quotes = smileWingQuotes({ ...snapInput, rate: ratePct / 100, dividend: divPct / 100 });
  const priciest = priciestInVol(
    ticks.map((t) => ({ label: t.name, strike: t.strike })),
    snapInput,
  );

  const pending = typed && guess.pending;
  const lesson = useMemo(
    () => smileLesson(caseId, { earnings: liveCase.constraint.kinds.includes("earnings") }),
    [caseId, liveCase.constraint.kinds],
  );
  const stacks = caseOn
    ? smileCaseStacks(lesson, startLevers).map((c) => ({
        id: c.id,
        label: c.label,
        iv: c.iv,
        stroke: c.stroke,
        opacity: c.opacity,
        dash: c.dash,
        width: c.width,
      }))
    : labeledGhosts;
  const goalMarks = caseOn
    ? smileGoalMarkers(
        target.rows,
        smileWingReads(
          lesson.answer.atmPct,
          lesson.answer.slope,
          lesson.answer.convexity,
          lesson.answer.days,
        ),
        pending ? null : now,
        model.forward,
      )
    : [];
  const progress = caseOn
    ? target.rows.map((key) =>
        smileProgress(key, pending ? null : now[key], target[key], startReads[key]),
      )
    : [];

  return (
    <PageShell kicker="The shape" title="Smile" formula="σ(k) = σATM + α·k + β·k²">
      <p className="mb-3 text-sm text-muted">
        Black-76 uses one vol. Markets give each strike its own, and the line through them is the
        smile. First you learn to read the curve as it is: the ATM level, then the vol sitting at a
        named strike. Later you read the sentiment in the shape: skew (puts bid versus calls) and
        curvature (both wings bid). Three knobs build it: level (ATM vol), skew (α) and curvature
        (β). For teaching, not advice.
      </p>
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("smile", !caseOn)} />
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
      {caseOn ? (
        <p className="mb-2 text-xs text-muted md:text-sm" data-testid="smile-stage">
          Level {level} · {SMILE_STAGE_LINE[smileStage(level)]}
        </p>
      ) : null}
      <ModeTabs mode={mode} onChange={setMode} />
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={() => reroll(level)}
          onEnter={setCaseNumber}
          task={smileTaskLine(level, liveCase.shape)}
          scenario={smileCaseStory(caseId)}
          constraint={liveCase.constraint.line}
          thingsToNote={smileGoalWhy(level, target.rows)}
          rows={target.rows.map((key) => ({
            label: SMILE_ASK_LABEL[key],
            yours: typed && guess.pending ? target[key].low - 0.01 : now[key],
            low: target[key].low,
            high: target[key].high,
            format: FORMAT[key],
            yoursLabel: typed && guess.pending ? "—" : undefined,
          }))}
        />
      ) : null}
      <div>
        <ChartDock lit={lit} inside={inside} pulseKey={caseId}>
          <SmileChart readMarks snapTicks={ticks} ghosts={stacks} goalMarks={goalMarks} compact />
          {caseOn ? (
            <div data-testid="smile-progress" className="mt-0.5 space-y-0.5">
              {progress.map((row) => (
                <p
                  key={row.ask}
                  className="text-xs leading-snug text-fg md:text-sm"
                  data-testid={`smile-progress-${row.ask}`}
                >
                  {row.line}
                </p>
              ))}
              <p
                className="flex flex-wrap gap-x-3 gap-y-0 text-[11px] text-muted"
                data-testid="smile-stack-legend"
              >
                <span>
                  <span className="text-brass">━━</span> Yours
                </span>
                {stacks.map((c) => (
                  <span key={String(c.id)}>
                    <span style={{ color: "var(--color-muted)" }}>
                      {c.id === "target" ? "╌╌" : "┄┄"}
                    </span>{" "}
                    {c.label}
                  </span>
                ))}
                <span>
                  <span className="text-brass">◎</span> Target
                  <span className="text-muted"> · </span>
                  <span className="text-brass">●</span> You
                </span>
              </p>
            </div>
          ) : now.wingsOk ? (
            <p className="mt-0.5 text-xs text-muted md:text-sm" data-testid="smile-priciest">
              Risk reversal {pts(now.rr)} · butterfly {pts(now.bf)} · priciest in vol:{" "}
              {priciest?.label ?? "—"}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-muted md:text-sm" data-testid="smile-wings-gone">
              This curve is so steep that no strike has a 25Δ call. Lower β.
            </p>
          )}
        </ChartDock>
        <ul className="mt-2 grid gap-0.5 text-xs md:text-sm" data-testid="smile-wing-readout">
          {quotes.map((q) => (
            <li
              key={q.id}
              className={
                q.side === "put" ? "text-put" : q.id === "atm" ? "text-muted" : "text-brass"
              }
            >
              {q.label}: K {q.strike.toFixed(2)} · vol {q.volPct.toFixed(1)}% · {q.side} $
              {q.price.toFixed(2)}
            </li>
          ))}
        </ul>
        {!caseOn ? (
          <div className="mt-2" data-testid="smile-shapes">
            <p className="text-sm text-muted">
              Story shapes (illustrative values, for teaching only). Each sets ATM vol, α and β.
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              {SMILE_SHAPES.map((shape) => {
                const active =
                  Math.abs(shape.atmPct - atmPct) < 1e-9 &&
                  Math.abs(shape.slope - slope) < 1e-9 &&
                  Math.abs(shape.convexity - convexity) < 1e-9;
                return (
                  <button
                    key={shape.id}
                    type="button"
                    title={shape.note}
                    data-testid={`smile-shape-${shape.id}`}
                    onClick={() =>
                      applySmileLevers({
                        atmPct: shape.atmPct,
                        slope: shape.slope,
                        convexity: shape.convexity,
                        days,
                      })
                    }
                    className={
                      "min-h-11 rounded-full border px-3 text-sm " +
                      (active ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
                    }
                  >
                    {shape.name}
                  </button>
                );
              })}
            </div>
            <div className="mt-2" data-testid="smile-compare">
              <div className="flex gap-2">
                <button
                  type="button"
                  data-testid="smile-compare-pin"
                  disabled={ghosts.length >= MAX_SMILE_GHOSTS}
                  onClick={() => {
                    setGhosts((current) => pinSmileCurve(current, liveParams, pinSeq));
                    setPinSeq((n) => n + 1);
                  }}
                  className="min-h-11 rounded-full border border-line bg-raised px-3 text-sm text-fg disabled:opacity-40"
                >
                  Pin curve
                </button>
                <button
                  type="button"
                  data-testid="smile-compare-clear"
                  disabled={ghosts.length === 0}
                  onClick={() => setGhosts([])}
                  className="min-h-11 rounded-full border border-line bg-raised px-3 text-sm text-fg disabled:opacity-40"
                >
                  Clear
                </button>
              </div>
              <p className="mt-1 text-xs text-muted md:text-sm">
                Pin, then pick another shape, e.g. Calm, then Crash fear, to see calm and panic side
                by side.
              </p>
              {labeledGhosts.length ? (
                <p className="mt-1 flex flex-wrap gap-1" data-testid="smile-compare-chips">
                  {labeledGhosts.map((g) => (
                    <span
                      key={g.id}
                      className="rounded-full border border-line px-2 py-0.5 text-xs text-muted"
                    >
                      {g.label}
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
        {typed ? (
          <TypePanel
            fields={typeFields}
            drafts={guess.drafts}
            onDraft={guess.onDraft}
            onSubmit={submitSmileGuess}
            error={guess.error}
            latest={guess.latest}
            history={guess.history}
            band={
              caseOn
                ? {
                    text: target.rows
                      .map(
                        (key) =>
                          `${SMILE_ASK_LABEL[key]} ${FORMAT[key](target[key].low)} to ${FORMAT[key](target[key].high)}`,
                      )
                      .join(" · "),
                  }
                : undefined
            }
            steps={typeSteps}
            held={heldForType(
              [
                ...standardHeld({ ratePct, divPct, days, volPct: atmPct }),
                { key: "slope", label: "α", value: HELD_FORMAT.plain(slope) },
                { key: "convexity", label: "β", value: HELD_FORMAT.plain(convexity) },
              ],
              typeFields.map((f) => f.key),
            )}
          />
        ) : (
          <div className="mt-2">
            <SliderField
              label="ATM level (σATM)"
              definition="vol"
              reason={why("vol")}
              disabled={heldByCase("vol")}
              hint={
                caseOn && !heldByCase("vol")
                  ? "Each +/− step is 0.5 vol points on the ATM level. The You marker and the line under the chart move with this lever."
                  : caseOn
                    ? undefined
                    : "Lifts or lowers the whole curve."
              }
              value={atmPct}
              min={volRange.min}
              max={volRange.max}
              step={SMILE_KNOB_STEP.vol}
              display={pct(atmPct / 100)}
              onChange={setAtmPct}
            />
            <SliderField
              label="Skew (α, tilt)"
              definition="slope"
              reason={why("slope")}
              disabled={heldByCase("slope")}
              hint={
                caseOn && !heldByCase("slope")
                  ? "Each +/− step tilts the 25Δ put and call vols. Watch the You marker and the distance line under the chart."
                  : caseOn
                    ? undefined
                    : "Negative lifts the put side (left). Positive lifts the call side (right)."
              }
              value={slope}
              min={slopeRange.min}
              max={slopeRange.max}
              step={SMILE_KNOB_STEP.slope}
              display={slope.toFixed(2)}
              onChange={setSlope}
            />
            <SliderField
              label="Curvature (β, bend)"
              definition="convexity"
              reason={why("convexity")}
              disabled={heldByCase("convexity")}
              hint={
                caseOn && !heldByCase("convexity")
                  ? "Each +/− step bends both wings. Watch the You markers and the distance line under the chart."
                  : caseOn
                    ? undefined
                    : "Bends both wings up."
              }
              value={convexity}
              min={convexityRange.min}
              max={convexityRange.max}
              step={SMILE_KNOB_STEP.convexity}
              display={convexity.toFixed(2)}
              onChange={setConvexity}
            />
            <SliderField
              label="Days"
              definition="days"
              reason={why("days")}
              disabled={caseOn}
              hint={caseOn ? undefined : "Days leave the curve alone. They move the 25Δ strikes."}
              value={days}
              min={daysRange.min}
              max={daysRange.max}
              step={1}
              display={`${days}d`}
              onChange={setDays}
            />
          </div>
        )}
      </div>
      <Guide
        purpose={[
          "This page shows how implied vol changes across strikes. IV (the page before) found one vol from one price. Here every strike gets its own vol, and the curve through them is the smile: σ(k) = σATM + α·k + β·k², with k = ln(K/F).",
          "It matters because the shape is how options price the chance of a big move. Crash fear lifts the put side (downside skew). A crop drought scare lifts the call side (upside skew). An earnings event lifts both wings (curvature). The cases teach one knob at a time: level, then skew, then curvature, then all three.",
        ]}
        steps={[
          "The horizontal axis is the strike, in dollars, with the Delta page’s names on top: 10ΔP and 25ΔP are puts below the forward, ATM sits at the forward (dashed line), 25ΔC and 10ΔC are calls above it. The vertical axis is implied vol.",
          "Higher on the chart means richer in vol. The white dot is the 25Δ put (−25) and the brass dot is the 25Δ call (+25). Under the chart, each marked strike shows its vol and its Black-76 price at that vol.",
          "Move the ATM level and the whole line lifts. Make α more negative and the left side lifts while the right side sinks. Raise β and both wings bend up.",
          "The rows read the wings: risk reversal (put vol − call vol) mostly follows α, butterfly (average wing vol − ATM) mostly follows β. In free practice, pick a story shape, Pin curve, then pick another to compare.",
        ]}
        terms={[
          {
            term: "At, in, and out of the money",
            def: MONEYNESS_ONE_LINER + " " + LOG_MONEYNESS_ONE_LINER,
            after: (
              <>
                {" "}
                <PriceMoneynessLink />
              </>
            ),
          },
          BLACK76_TERM,
          {
            term: "Implied vol (from IV)",
            def: "The vol that makes the Black-76 price match a market price. On this page each strike has its own.",
          },
          {
            term: "25Δ put and 25Δ call (from Delta)",
            def: "The strikes where put delta is −0.25 and call delta is +0.25: a moderate downside put and a moderate upside call. They move a little when the curve moves, because each strike’s delta uses its own vol.",
          },
          {
            term: "ATM level (σATM)",
            def: "The vol at the forward (K = F, k = 0). It lifts or lowers the whole curve.",
          },
          {
            term: "Skew (α)",
            def: "The tilt of the curve at the forward: vol added per unit of k = ln(K/F). Negative α lifts the put side (equity crash fear); positive α lifts the call side (a commodity spike scare).",
          },
          {
            term: "Curvature (β)",
            def: "The bend. Positive β lifts both wings above the middle even when the skew is zero, as before an earnings event.",
          },
          {
            term: "Vol points",
            def: "A difference between two vols, in percent: 25% minus 22% is +3 vol points.",
          },
          {
            term: "Risk reversal (25Δ)",
            def: "25Δ put vol minus 25Δ call vol, in vol points. Positive when puts are richer, negative when calls are. Mostly set by α. Some markets (FX) quote it the other way round, call minus put.",
          },
          {
            term: "Butterfly (25Δ)",
            def: "The average of the 25Δ put and call vols, minus ATM vol. How far the wings sit above the middle. Mostly set by β.",
          },
          {
            term: "25Δ put minus ATM",
            def: "How many vol points the 25Δ put sits over ATM. It equals the butterfly plus half the risk reversal.",
          },
        ]}
        afterDefinitions={<GreeksDeeperLink />}
        equations={PAGE_EQUATIONS.smile}
      />
    </PageShell>
  );
}
