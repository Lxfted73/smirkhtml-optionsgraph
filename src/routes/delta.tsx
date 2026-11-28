import { createFileRoute } from "@tanstack/react-router";
import { DeltaChart, PageShell, SliderField, num, pct, useDeskModel } from "@/components/desk-ui";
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

  return (
    <PageShell kicker="Forward delta" title="Delta" formula="Call Δ = N(d1) · Put Δ = −N(−d1)">
      <DeltaChart />
      <p className="mt-2 text-sm text-muted">
        25Δ put {num(model.marks.putStrike)} · 25Δ call {num(model.marks.callStrike)}
      </p>
      <div className="mt-2">
        <SliderField label="Days" hint="Shorter expiry steepens delta." value={days} min={1} max={365} step={1} display={`${days}d`} onChange={setDays} />
        <SliderField label="ATM vol" value={atmPct} min={5} max={80} step={0.5} display={pct(atmPct / 100)} onChange={setAtmPct} />
        <SliderField label="Slope α" hint="Skew moves the 25Δ strikes." value={slope} min={-1.2} max={0.6} step={0.01} display={slope.toFixed(2)} onChange={setSlope} />
      </div>
    </PageShell>
  );
}
