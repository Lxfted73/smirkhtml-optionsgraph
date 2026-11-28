import { createFileRoute } from "@tanstack/react-router";
import { CaseMark, Guide, PageShell, SliderField, num, pct, useDeskModel } from "@/components/desk-ui";
import { forwardCase } from "@/lib/cases";
import { useDeskStore } from "@/lib/desk-store";

export const Route = createFileRoute("/")({ component: ForwardPage });

function ForwardPage() {
  const model = useDeskModel();
  const caseId = useDeskStore((s) => s.forwardCase);
  const reroll = useDeskStore((s) => s.rerollForward);
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const days = useDeskStore((s) => s.days);
  const setSpot = useDeskStore((s) => s.setSpot);
  const setRatePct = useDeskStore((s) => s.setRatePct);
  const setDivPct = useDeskStore((s) => s.setDivPct);
  const setDays = useDeskStore((s) => s.setDays);
  const band = forwardCase(caseId);

  return (
    <PageShell kicker="Where the center sits" title="Forward" formula="F = S · exp((r − q) · T)">
      <CaseMark
        caseId={caseId}
        onNew={reroll}
        task="Move the levers until your forward sits in the band."
        rows={[{ label: "Your forward", yours: model.forward, low: band.low, high: band.high, format: (value) => num(value) }]}
      />
      <SliderField label="Spot" value={spot} min={20} max={400} step={1} display={num(spot, 0)} onChange={setSpot} />
      <SliderField label="Rate" value={ratePct} min={0} max={10} step={0.1} display={pct(ratePct / 100)} onChange={setRatePct} />
      <SliderField label="Dividend yield" value={divPct} min={0} max={8} step={0.1} display={pct(divPct / 100)} onChange={setDivPct} />
      <SliderField label="Days" value={days} min={1} max={365} step={1} display={`${days}d`} onChange={setDays} />
      <Guide
        steps={[
          "The forward is the stock price pulled forward by the rate and pushed back by dividends.",
          "Your number is on the right. The band under it is close enough.",
          "Move spot first. Rate and dividends matter more when there are more days left.",
        ]}
        terms={[
          { term: "Forward", def: "F = S·exp((r−q)T). Where the at-the-money strike lives. Not the spot." },
          { term: "Case", def: "A numbered target. The same number is always the same target." },
          { term: "Band", def: "Close enough. Land in it and the gold word shows under your number. Step back out and the word goes away." },
        ]}
      />
    </PageShell>
  );
}
