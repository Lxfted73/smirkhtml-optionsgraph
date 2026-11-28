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
import { smileCase, smileNow } from "@/lib/cases";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { useDeskStore } from "@/lib/desk-store";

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
  const target = smileCase(caseId);
  const level = target.level;
  const now = smileNow(atmPct, slope, convexity, days);
  const caseOn = useDeskStore((s) => s.caseOn.smile);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  useCaseUrl(caseId, setCaseNumber, caseOn);

  // Case on: a lever the case does not free is held. Case off: open travel, nothing held.
  const heldByCase = (key: SmileLeverKey) => caseOn && !SMILE_CASE[level][key];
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

  // Held levers sit at the case constants.
  useEffect(() => {
    if (!caseOn) return;
    if (target.locks.atmPct != null) setAtmPct(target.locks.atmPct);
    if (target.locks.slope != null) setSlope(target.locks.slope);
    if (target.locks.convexity != null) setConvexity(target.locks.convexity);
    if (target.locks.days != null) setDays(target.locks.days);
  }, [
    caseOn,
    caseId,
    target.locks.atmPct,
    target.locks.slope,
    target.locks.convexity,
    target.locks.days,
    setAtmPct,
    setSlope,
    setConvexity,
    setDays,
  ]);

  // A preset sets slope and convexity together, so it needs both free and inside the case range.
  const presetFits = (preset: { slope: number; convexity: number }) =>
    !heldByCase("slope") &&
    !heldByCase("convexity") &&
    clampToRange(preset.slope, slopeRange) === preset.slope &&
    clampToRange(preset.convexity, convexityRange) === preset.convexity;

  const rowDefs = {
    atm: { label: "ATM vol", yours: now.atm, band: target.atm },
    skew90: { label: "90% skew", yours: now.skew90, band: target.skew90 },
    rr: { label: "25Δ gap", yours: now.rr, band: target.rr },
  } as const;

  return (
    <PageShell kicker="The shape" title="Implied vol" formula="σ(k) = σATM + α·k + β·k²">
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
        <CaseMark
          caseId={caseId}
          onNew={() => reroll(level)}
          onEnter={setCaseNumber}
          task={TASK[level]}
          rows={target.rows.map((key) => ({
            label: rowDefs[key].label,
            yours: rowDefs[key].yours,
            low: rowDefs[key].band.low,
            high: rowDefs[key].band.high,
            format: pct,
          }))}
        />
      ) : null}
      <div>
        <ChartDock>
          <SmileChart />
          <p className="mt-1 text-sm text-muted">
            Live, at {days} days: 90% skew {pct(model.skew90)} · 25Δ gap {pct(model.riskReversal)}
          </p>
        </ChartDock>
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
            label="Slope α"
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
            label="Convexity β"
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
      </div>
      <Guide
        purpose={[
          "This page computes implied volatility at every strike from three numbers: the level σATM, the slope α, and the convexity β, as σ(k) = σATM + α·k + β·k², with k = ln(K/F).",
          "It matters because Black-76 uses one volatility, but the market gives each strike its own. The shape of that curve is how options price the chance of a big move. For equities, puts below the forward cost more vol than calls above it, which is the skew. A flat line is the Black-76 assumption. A tilted one shows what the market is paying to be protected from.",
        ]}
        steps={[
          "The horizontal axis is the strike, in dollars. The vertical axis is implied volatility. The dashed vertical line is the forward, not the spot.",
          "Higher on the chart means that strike’s option is richer in vol. The gold vertical line is the strike being read.",
          "A curve that rises as you move left is equity skew: downside strikes cost more vol.",
          "Raise ATM vol and the whole curve lifts. Drag the slope α more negative and the left wing lifts and the right wing sinks. Drag the convexity β up and both wings lift off the middle.",
        ]}
        terms={[
          {
            term: "ATM",
            def: "The strike at the forward. Its vol, σATM, is the level of the whole curve.",
          },
          {
            term: "Log-moneyness k",
            def: "k = ln(K/F). Zero at the forward, negative for strikes below it.",
          },
          {
            term: "Slope α",
            def: "Vol added per unit of k. Negative α is a smirk: puts richer than calls.",
          },
          { term: "Convexity β", def: "The smile. Both wings rise even when the slope is zero." },
          {
            term: "90% skew",
            def: "IV at 0.90×F minus ATM vol. Extra vol paid for a 10% drop from the forward.",
          },
          { term: "25Δ gap", def: "IV of the 25-delta put minus IV of the 25-delta call." },
        ]}
        equations={PAGE_EQUATIONS.smile}
      />
    </PageShell>
  );
}
