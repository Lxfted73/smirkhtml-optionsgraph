import { createFileRoute } from "@tanstack/react-router";
import { PageShell, PriceChart, SliderField, num, pct, useDeskModel } from "@/components/desk-ui";
import { useDeskStore } from "@/lib/desk-store";

export const Route = createFileRoute("/price")({ component: PricePage });

function PricePage() {
  const model = useDeskModel();
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const days = useDeskStore((s) => s.days);
  const atmPct = useDeskStore((s) => s.atmPct);
  const setSpot = useDeskStore((s) => s.setSpot);
  const setRatePct = useDeskStore((s) => s.setRatePct);
  const setDivPct = useDeskStore((s) => s.setDivPct);
  const setDays = useDeskStore((s) => s.setDays);
  const setAtmPct = useDeskStore((s) => s.setAtmPct);

  return (
    <PageShell kicker="Black-76" title="Price" formula="C = e^(−rT) [F N(d1) − K N(d2)]">
      <PriceChart />
      <p className="mt-2 text-sm text-muted">
        Forward {num(model.forward)} · call at probe {num(model.probe.call, 2)} · put {num(model.probe.put, 2)}
      </p>
      <div className="mt-2">
        <SliderField label="Spot" value={spot} min={20} max={400} step={1} display={num(spot, 0)} onChange={setSpot} />
        <SliderField label="ATM vol" value={atmPct} min={5} max={80} step={0.5} display={pct(atmPct / 100)} onChange={setAtmPct} />
        <SliderField label="Days" value={days} min={1} max={365} step={1} display={`${days}d`} onChange={setDays} />
        <SliderField label="Rate" value={ratePct} min={0} max={10} step={0.1} display={pct(ratePct / 100)} onChange={setRatePct} />
        <SliderField label="Dividend yield" value={divPct} min={0} max={8} step={0.1} display={pct(divPct / 100)} onChange={setDivPct} />
      </div>
    </PageShell>
  );
}
