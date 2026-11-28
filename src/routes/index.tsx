import { createFileRoute } from "@tanstack/react-router";
import { PageShell, PresetRow, SliderField, SmileChart, pct, useDeskModel } from "@/components/desk-ui";
import { useDeskStore } from "@/lib/desk-store";

export const Route = createFileRoute("/")({ component: SmilePage });

function SmilePage() {
  const model = useDeskModel();
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const convexity = useDeskStore((s) => s.convexity);
  const setAtmPct = useDeskStore((s) => s.setAtmPct);
  const setSlope = useDeskStore((s) => s.setSlope);
  const setConvexity = useDeskStore((s) => s.setConvexity);

  return (
    <PageShell kicker="Smile Lab" title="Implied vol" formula="σ(k) = σATM + α·k + β·k²">
      <SmileChart />
      <p className="mt-2 text-sm text-muted">
        90% skew {pct(model.skew90)} · 25Δ risk reversal {pct(model.riskReversal)}
      </p>
      <div className="mt-2">
        <PresetRow />
        <SliderField label="ATM vol" value={atmPct} min={5} max={80} step={0.5} display={pct(atmPct / 100)} onChange={setAtmPct} />
        <SliderField label="Slope α" hint="Negative lifts the put wing." value={slope} min={-1.2} max={0.6} step={0.01} display={slope.toFixed(2)} onChange={setSlope} />
        <SliderField label="Convexity β" hint="Positive lifts both wings." value={convexity} min={0} max={8} step={0.05} display={convexity.toFixed(2)} onChange={setConvexity} />
      </div>
    </PageShell>
  );
}
