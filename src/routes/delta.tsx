import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  ChartDock,
  DeltaChart,
  Guide,
  CaseSwitch,
  PageShell,
  SliderField,
  num,
  pct,
  useDeskModel,
} from "@/components/desk-ui";
import { DELTA_TRAVEL, travelOf } from "@/lib/case-ranges";
import { DELTA_WHY } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { deltaCase } from "@/lib/cases";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { useDeskStore } from "@/lib/desk-store";

export const Route = createFileRoute("/delta")({ component: DeltaPage });

function DeltaPage() {
  const model = useDeskModel();
  const days = useDeskStore((s) => s.days);
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const setDays = useDeskStore((s) => s.setDays);
  const setAtmPct = useDeskStore((s) => s.setAtmPct);
  const setSlope = useDeskStore((s) => s.setSlope);
  const caseId = useDeskStore((s) => s.deltaCase);
  const reroll = useDeskStore((s) => s.rerollDelta);
  const band = deltaCase(caseId);
  const caseOn = useDeskStore((s) => s.caseOn.delta);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  const daysRange = travelOf(DELTA_TRAVEL.days, caseOn);
  const volRange = travelOf(DELTA_TRAVEL.vol, caseOn);
  const slopeRange = travelOf(DELTA_TRAVEL.slope, caseOn);
  useCaseClamp(caseOn, [
    { value: days, range: daysRange, set: setDays },
    { value: atmPct, range: volRange, set: setAtmPct },
    { value: slope, range: slopeRange, set: setSlope },
  ]);
  const moneyness = model.marks.putStrike / model.forward;

  return (
    <PageShell
      kicker="How far the strike sits"
      title="Delta"
      formula="Call Δ = N(d1) · Put Δ = −N(−d1)"
    >
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("delta", !caseOn)} />
      </div>
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={reroll}
          task="Put the 25-delta put on the band. The number is the strike divided by the forward."
          rows={[
            {
              label: "25Δ put",
              yours: moneyness,
              low: band.low,
              high: band.high,
              format: (value) => pct(value, 1),
            },
          ]}
        />
      ) : null}
      <div>
        <ChartDock>
          <DeltaChart />
          <p className="mt-1 text-sm text-muted">
            25Δ put {num(model.marks.putStrike)} · 25Δ call {num(model.marks.callStrike)}
          </p>
        </ChartDock>
        <div className="mt-2">
          <SliderField
            label="Days"
            definition="days"
            reason={caseOn ? DELTA_WHY.days : undefined}
            hint="Shorter expiry steepens delta."
            value={days}
            min={daysRange.min}
            max={daysRange.max}
            step={1}
            display={`${days}d`}
            onChange={setDays}
          />
          <SliderField
            label="ATM vol"
            definition="vol"
            reason={caseOn ? DELTA_WHY.vol : undefined}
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
            reason={caseOn ? DELTA_WHY.slope : undefined}
            hint="Skew moves the 25Δ strikes."
            value={slope}
            min={slopeRange.min}
            max={slopeRange.max}
            step={0.01}
            display={slope.toFixed(2)}
            onChange={setSlope}
          />
        </div>
      </div>
      <Guide
        purpose={[
          "This page computes delta: how much an option moves for a small move in the forward, N(d1) for a call and −N(−d1) for a put. It also finds the strike that has a given delta, here 25.",
          "It matters because delta is the hedge ratio. It says how many shares offset one option, and it is a rough guide to the odds of finishing in the money. Desks name options by delta, not by strike, so the 25-delta put means a moderate downside put whatever the stock price is. Skew changes each strike’s own vol, so moving the slope moves which strike has 25 delta.",
        ]}
        steps={[
          "The horizontal axis is the strike, in dollars. The vertical axis is delta, from −1 to +1. The gold curve is call delta. The light curve is put delta.",
          "Call delta starts near 1 on the left (deep in the money) and fades toward 0 on the right. Put delta is near 0 on the left and near −1 on the right.",
          "The horizontal lines at +0.25 and −0.25 mark the strikes a desk calls 25-delta. Where the light curve crosses −0.25 is the 25-delta put.",
          "Shorten the days or cut vol and both curves get steeper. The 25-delta strikes move closer to the forward.",
          "A more negative slope α does not rewrite the delta formula. It changes which strike has 25 delta, because that strike’s own vol changed.",
        ]}
        terms={[
          {
            term: "Forward call delta",
            def: "N(d1). The Black-76 weight on the forward, before dividend discount.",
          },
          { term: "Forward put delta", def: "−N(−d1). Same distance below zero." },
          {
            term: "Spot delta",
            def: "Forward delta times exp(−qT). That is the change in price for a one-point move in the spot.",
          },
          {
            term: "25Δ put",
            def: "The strike where put forward delta is −0.25. It sits below the forward.",
          },
        ]}
        equations={PAGE_EQUATIONS.delta}
      />
    </PageShell>
  );
}
