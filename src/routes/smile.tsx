import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  ChartDock,
  Guide,
  CaseSwitch,
  PageShell,
  PresetRow,
  SliderField,
  SmileChart,
  pct,
  useDeskModel,
} from "@/components/desk-ui";
import {
  SMILE_CASE,
  smileRange,
  clampToRange,
  type PriceLevelId,
  type SmileLeverKey,
} from "@/lib/case-ranges";
import { SMILE_PRESETS_WHY, smileWhy } from "@/lib/case-reasons";
import { useCaseUrl } from "@/lib/use-case-url";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { smileNow } from "@/lib/cases";
import { smileLiveCase, smileLiveStart } from "@/lib/case-live";
import { smileCaseStory } from "@/lib/case-stories";
import { typeChartLit } from "@/lib/chart-lit";
import { DELTA_MONEYNESS_PROXY_NOTE, LOG_MONEYNESS_ONE_LINER, MONEYNESS_ONE_LINER } from "@/lib/moneyness";
import { PriceMoneynessLink } from "@/components/moneyness-link";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { BLACK76_TERM, ProbeDeeperLink } from "@/components/deeper-notes";
import { useDeskStore } from "@/lib/desk-store";
import { ModeTabs, TypePanel, parseTypedNumber } from "@/components/type-panel";
import { useTypeMode, useTypedGuess } from "@/lib/use-type-mode";
import { missToBand, typeOutputMessage } from "@/lib/type-mode";
import { smileTypeSteps } from "@/lib/page-type-steps";

export const Route = createFileRoute("/smile")({ component: SmilePage });

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

const TASK: Record<PriceLevelId, string> = {
  1: "Only ATM vol moves. Slope, convexity, and days are held. Match the level.",
  2: "ATM vol and slope move. Convexity and days are held. Match the level and the 90% skew.",
  3: "ATM vol, slope, and convexity move. Days are held at 30. Match the level, the 90% skew, and the 25-delta gap.",
  4: "Every lever moves, including days. A rare but plausible setup: vol, slope, and convexity sit about 2 standard deviations from normal. Match the level, the 90% skew, and the 25-delta gap.",
  5: "Every lever moves over its widest case range. A rarer but plausible setup: vol, slope, and convexity sit about 3 standard deviations from normal. Match the level, the 90% skew, and the 25-delta gap.",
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
  const setAtmPct = useDeskStore((s) => s.setAtmPct);
  const setSlope = useDeskStore((s) => s.setSlope);
  const setConvexity = useDeskStore((s) => s.setConvexity);
  const setDays = useDeskStore((s) => s.setDays);
  const applySmileLevers = useDeskStore((s) => s.applySmileLevers);
  const liveCase = smileLiveCase(caseId);
  const target = liveCase.quiz;
  const level = target.level;
  const now = smileNow(atmPct, slope, convexity, days);
  const caseOn = useDeskStore((s) => s.caseOn.smile);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  useCaseUrl(caseId, setCaseNumber, caseOn);
  const { mode, setMode, typed } = useTypeMode();
  const guess = useTypedGuess();
  useEffect(() => {
    guess.reset();
  }, [caseOn, caseId, guess.reset]);

  // Case on: a lever the case does not free is held. Case off: open travel, nothing held.
  const heldByCase = (key: SmileLeverKey) => caseOn && (!SMILE_CASE[level][key] || liveCase.extraHoldKeys.includes(key));
  const range = (key: SmileLeverKey) =>
    heldByCase(key) ? smileRange(level, key, false) : smileRange(level, key, caseOn);
  const why = (key: SmileLeverKey) => (caseOn ? smileWhy(level, key) : undefined);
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

  // Case on: held levers at the case constants, free levers at a seeded start outside the band.
  useEffect(() => {
    if (!caseOn) return;
    applySmileLevers(smileLiveStart(caseId));
  }, [caseOn, caseId, applySmileLevers]);

  // A preset sets slope and convexity together, so it needs both free and inside the case range.
  const presetFits = (preset: { slope: number; convexity: number }) =>
    !heldByCase("slope") &&
    !heldByCase("convexity") &&
    clampToRange(preset.slope, slopeRange) === preset.slope &&
    clampToRange(preset.convexity, convexityRange) === preset.convexity;

  const typeFields = [
    !heldByCase("vol") ? { key: "vol", label: "ATM vol %", min: volRange.min, max: volRange.max, suffix: "%" } : null,
    !heldByCase("slope") ? { key: "slope", label: "α (slope)", min: slopeRange.min, max: slopeRange.max } : null,
    !heldByCase("convexity") ? { key: "convexity", label: "β (curvature)", min: convexityRange.min, max: convexityRange.max } : null,
    !heldByCase("days") ? { key: "days", label: "Days", min: daysRange.min, max: daysRange.max, suffix: "d" } : null,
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
    const live = smileNow(next.atmPct, next.slope, next.convexity, next.days);
    if (!caseOn) {
      guess.push({
        message: `ATM ${pct(live.atm)} · 90% skew ${pct(live.skew90)} · 25Δ gap ${pct(live.rr)}.`,
        summary: pct(live.atm),
        inside: false,
      });
      return;
    }
    const rows = target.rows.map((key) => {
      const value = key === "atm" ? live.atm : key === "skew90" ? live.skew90 : live.rr;
      const edge = missToBand(value, target[key].low, target[key].high);
      return { key, value, ...edge };
    });
    const inside = rows.every((row) => row.inside);
    const worst = rows.reduce((a, b) => (Math.abs(b.miss) > Math.abs(a.miss) ? b : a));
    guess.push({
      message: typeOutputMessage(worst.miss, inside, { level, caseOn }, { unit: "in vol", digits: 3, aLot: 0.05, aBit: 0.01 }),
      summary: rows.map((row) => pct(row.value)).join(" · "),
      inside,
    });
  }

  const typeSteps = smileTypeSteps({
    days: heldByCase("days") ? days : undefined,
    atmPct: heldByCase("vol") ? atmPct : undefined,
    slope: heldByCase("slope") ? slope : undefined,
    convexity: heldByCase("convexity") ? convexity : undefined,
    free: typeFields.map((field) => field.label),
  });

  const rowDefs = {
    atm: { label: "ATM vol", yours: now.atm, band: target.atm },
    skew90: { label: "90% skew", yours: now.skew90, band: target.skew90 },
    rr: { label: "25Δ gap", yours: now.rr, band: target.rr },
  } as const;

  const allInside = caseOn && target.rows.every((key) => {
    const row = rowDefs[key];
    return row.yours >= row.band.low && row.yours <= row.band.high;
  });
  const inside = typed ? Boolean(guess.latest?.inside) : allInside;
  const lit = typeChartLit({
    caseOn,
    typed,
    hasGuess: !guess.pending,
    dirty: guess.dirty,
    inside,
  });

  return (
    <PageShell kicker="The shape" title="Smile" formula="σ(k) = σATM + α·k + β·k²">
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
      <ModeTabs mode={mode} onChange={setMode} />
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={() => reroll(level)}
          onEnter={setCaseNumber}
          task={TASK[level]}
          scenario={smileCaseStory(caseId)}
          constraint={liveCase.constraint.line}
          rows={target.rows.map((key) => ({
            label: rowDefs[key].label,
            yours: typed && guess.pending ? rowDefs[key].band.low - 0.01 : rowDefs[key].yours,
            low: rowDefs[key].band.low,
            high: rowDefs[key].band.high,
            format: pct,
            yoursLabel: typed && guess.pending ? "—" : undefined,
          }))}
        />
      ) : null}
      <div>
        <ChartDock lit={lit} inside={inside} pulseKey={caseId}>
          <SmileChart readMarks />
          <p className="mt-1 text-sm text-muted">
            Live, at {days} days: 90% skew {pct(model.skew90)} at the 90% dot (K = 0.90×F) · 25Δ
            gap {pct(model.riskReversal)} from the 25ΔP and 25ΔC dots.
          </p>
          <p className="mt-0.5 text-xs text-muted md:text-sm">
            Dots: 90% is the skew strike. 25ΔP and 25ΔC are the 25-delta put and call. A label
            hides if two marks sit too close.
          </p>
        </ChartDock>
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
                      .map((key) => `${rowDefs[key].label} ${pct(rowDefs[key].band.low)} to ${pct(rowDefs[key].band.high)}`)
                      .join(" · "),
                  }
                : undefined
            }
            steps={typeSteps}
          />
        ) : (
        <div className="mt-2">
          <PresetRow fits={caseOn ? presetFits : undefined} blockedReason={SMILE_PRESETS_WHY} />
          {caseOn ? <p className="mt-1 text-sm text-muted">{SMILE_PRESETS_WHY}</p> : null}
          <SliderField
            label="ATM vol"
            definition="vol"
            reason={why("vol")}
            disabled={heldByCase("vol")}
            value={atmPct}
            min={volRange.min}
            max={volRange.max}
            step={0.5}
            display={pct(atmPct / 100)}
            onChange={setAtmPct}
          />
          <SliderField
            label="α (slope)"
            definition="slope"
            reason={why("slope")}
            disabled={heldByCase("slope")}
            hint="Negative lifts the put wing."
            value={slope}
            min={slopeRange.min}
            max={slopeRange.max}
            step={0.01}
            display={slope.toFixed(2)}
            onChange={setSlope}
          />
          <SliderField
            label="β (curvature)"
            definition="convexity"
            reason={why("convexity")}
            disabled={heldByCase("convexity")}
            hint="Positive lifts both wings."
            value={convexity}
            min={convexityRange.min}
            max={convexityRange.max}
            step={0.05}
            display={convexity.toFixed(2)}
            onChange={setConvexity}
          />
          <SliderField
            label="Days"
            definition="days"
            reason={why("days")}
            disabled={heldByCase("days")}
            hint="Days leaves the curve alone. It moves the 25-delta strikes."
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
          "This page asks how implied vol changes across strikes: given the smile σ(k) = σATM + α·k + β·k², with k = ln(K/F), what vol does each strike have, and how do the level, α (slope), and β (curvature) change the curve? The IV page is the opposite step: one option’s price, one vol.",
          "It matters because Black-76 uses one volatility, but the market gives each strike its own. The shape of that curve is how options price the chance of a big move. For equities, puts below the forward cost more vol than calls above it, which is the skew. A flat line is the Black-76 assumption. A tilted one shows what the market is paying to be protected from.",
        ]}
        steps={[
          "The horizontal axis is the strike, in dollars. The vertical axis is implied volatility. The dashed vertical line is the forward, not the spot.",
          "Higher on the chart means that strike’s option is richer in vol. The gold vertical line is the strike being read.",
          "A curve that rises as you move left is equity skew: downside strikes cost more vol.",
          "The dots mark the 90% skew strike (K = 0.90×F) and the 25-delta put and call. Raise ATM vol and the whole curve lifts. Drag α (slope) more negative and the left wing lifts and the right wing sinks. Drag β (curvature) up and both wings lift off the middle.",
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
          {
            term: "Delta as a moneyness proxy",
            def: DELTA_MONEYNESS_PROXY_NOTE,
          },

          BLACK76_TERM,
          {
            term: "ATM",
            def: "The strike at the forward. Its vol, σATM, is the level of the whole curve.",
          },
          {
            term: "Log-moneyness k",
            def: "k = ln(K/F). Zero at the forward, negative for strikes below it.",
          },
          {
            term: "α (slope)",
            def: "Vol added per unit of k. Negative α is a smirk: puts richer than calls.",
          },
          { term: "β (curvature)", def: "The smile. Both wings rise even when the slope is zero." },
          {
            term: "90% skew",
            def: "IV at 0.90×F minus ATM vol. Extra vol paid for a 10% drop from the forward.",
          },
          { term: "25Δ gap", def: "IV of the 25-delta put minus IV of the 25-delta call." },
        ]}
        afterDefinitions={<ProbeDeeperLink />}
        equations={PAGE_EQUATIONS.smile}
      />
    </PageShell>
  );
}
