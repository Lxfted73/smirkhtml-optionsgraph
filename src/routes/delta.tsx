import { createFileRoute } from "@tanstack/react-router";
import { CaseMark, DeltaChart, Guide, PageShell, SliderField, num, pct, useDeskModel } from "@/components/desk-ui";
import { deltaCase } from "@/lib/cases";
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
  const moneyness = model.marks.putStrike / model.forward;

  return (
    <PageShell kicker="How far the strike sits" title="Delta" formula="Call Δ = N(d1) · Put Δ = −N(−d1)">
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
      <DeltaChart />
      <p className="mt-2 text-sm text-muted">
        25Δ put {num(model.marks.putStrike)} · 25Δ call {num(model.marks.callStrike)}
      </p>
      <div className="mt-2">
        <SliderField label="Days" hint="Shorter expiry steepens delta." value={days} min={1} max={365} step={1} display={`${days}d`} onChange={setDays} />
        <SliderField label="ATM vol" value={atmPct} min={5} max={80} step={0.5} display={pct(atmPct / 100)} onChange={setAtmPct} />
        <SliderField label="Slope α" hint="Skew moves the 25Δ strikes." value={slope} min={-1.2} max={0.6} step={0.01} display={slope.toFixed(2)} onChange={setSlope} />
      </div>
      <Guide
        steps={[
          "Call delta starts near 1 on the left (deep in the money) and fades toward 0 on the right.",
          "Put delta is the negative curve, near 0 on the left and near −1 on the right.",
          "The horizontal lines at +0.25 and −0.25 mark the strikes a desk calls 25-delta.",
          "Shorten the expiry or cut vol and the curves get steeper. Those 25-delta strikes move closer to the forward.",
          "A more negative α does not rewrite the delta formula. It changes which strike has 25 delta, because that strike’s own vol changed.",
        ]}
        terms={[
          { term: "Forward call delta", def: "N(d1). The Black-76 weight on the forward, before dividend discount." },
          { term: "Forward put delta", def: "−N(−d1). Same distance below zero." },
          { term: "Spot delta", def: "Forward delta times exp(−qT). That is the change in price for a one-point move in the spot." },
          { term: "25Δ put", def: "The strike where put forward delta is −0.25. It sits below the forward." },
        ]}
      />
    </PageShell>
  );
}
