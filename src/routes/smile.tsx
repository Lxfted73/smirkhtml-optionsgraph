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
import { SMILE_TRAVEL, clampToRange, travelOf } from "@/lib/case-ranges";
import { SMILE_WHY } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { smileCase, smileNow } from "@/lib/cases";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { useDeskStore } from "@/lib/desk-store";

export const Route = createFileRoute("/smile")({ component: SmilePage });

function SmilePage() {
  const model = useDeskModel();
  const caseId = useDeskStore((s) => s.smileCase);
  const reroll = useDeskStore((s) => s.rerollSmile);
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const convexity = useDeskStore((s) => s.convexity);
  const setAtmPct = useDeskStore((s) => s.setAtmPct);
  const setSlope = useDeskStore((s) => s.setSlope);
  const setConvexity = useDeskStore((s) => s.setConvexity);
  const target = smileCase(caseId);
  const now = smileNow(atmPct, slope, convexity);
  const caseOn = useDeskStore((s) => s.caseOn.smile);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  const volRange = travelOf(SMILE_TRAVEL.vol, caseOn);
  const slopeRange = travelOf(SMILE_TRAVEL.slope, caseOn);
  const convexityRange = travelOf(SMILE_TRAVEL.convexity, caseOn);
  useCaseClamp(caseOn, [
    { value: atmPct, range: volRange, set: setAtmPct },
    { value: slope, range: slopeRange, set: setSlope },
    { value: convexity, range: convexityRange, set: setConvexity },
  ]);
  const presetFits = (preset: { slope: number; convexity: number }) =>
    clampToRange(preset.slope, slopeRange) === preset.slope &&
    clampToRange(preset.convexity, convexityRange) === preset.convexity;

  return (
    <PageShell kicker="The shape" title="Implied vol" formula="σ(k) = σATM + α·k + β·k²">
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("smile", !caseOn)} />
      </div>
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={reroll}
          task="Match the level, the 90% skew, and the 25-delta gap. Read at 30 days, so days do not count."
          rows={[
            {
              label: "ATM vol",
              yours: now.atm,
              low: target.atm.low,
              high: target.atm.high,
              format: pct,
            },
            {
              label: "90% skew",
              yours: now.skew90,
              low: target.skew90.low,
              high: target.skew90.high,
              format: pct,
            },
            {
              label: "25Δ gap",
              yours: now.rr,
              low: target.rr.low,
              high: target.rr.high,
              format: pct,
            },
          ]}
        />
      ) : null}
      <div>
        <ChartDock>
          <SmileChart />
          <p className="mt-1 text-sm text-muted">
            Live, at your days: 90% skew {pct(model.skew90)} · 25Δ gap {pct(model.riskReversal)}
          </p>
        </ChartDock>
        <div className="mt-2">
          <PresetRow fits={caseOn ? presetFits : undefined} blockedReason={SMILE_WHY.presets} />
          {caseOn ? <p className="mt-1 text-sm text-muted">{SMILE_WHY.presets}</p> : null}
          <SliderField
            label="ATM vol"
            definition="vol"
            reason={caseOn ? SMILE_WHY.vol : undefined}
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
            reason={caseOn ? SMILE_WHY.slope : undefined}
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
            reason={caseOn ? SMILE_WHY.convexity : undefined}
            hint="Positive lifts both wings."
            value={convexity}
            min={convexityRange.min}
            max={convexityRange.max}
            step={0.05}
            display={convexity.toFixed(2)}
            onChange={setConvexity}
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
