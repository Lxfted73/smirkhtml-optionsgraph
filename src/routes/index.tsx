import { createFileRoute } from "@tanstack/react-router";
import { CaseMark, Guide, CaseSwitch, PageShell, SliderField, num, pct, useDeskModel } from "@/components/desk-ui";
import { FORWARD_TRAVEL, travelOf } from "@/lib/case-ranges";
import { FORWARD_WHY } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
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
  const caseOn = useDeskStore((s) => s.caseOn.forward);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  const spotRange = travelOf(FORWARD_TRAVEL.spot, caseOn);
  const rateRange = travelOf(FORWARD_TRAVEL.rate, caseOn);
  const divRange = travelOf(FORWARD_TRAVEL.div, caseOn);
  const daysRange = travelOf(FORWARD_TRAVEL.days, caseOn);
  useCaseClamp(caseOn, [
    { value: spot, range: spotRange, set: setSpot },
    { value: ratePct, range: rateRange, set: setRatePct },
    { value: divPct, range: divRange, set: setDivPct },
    { value: days, range: daysRange, set: setDays },
  ]);

  return (
    <PageShell kicker="Where the center sits" title="Forward" formula="F = S · exp((r − q) · T)">
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("forward", !caseOn)} />
      </div>
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={reroll}
          task="Move the levers until your forward sits in the band."
          rows={[{ label: "Your forward", yours: model.forward, low: band.low, high: band.high, format: (value) => num(value) }]}
        />
      ) : null}
      <SliderField label="Spot" definition="spot" reason={caseOn ? FORWARD_WHY.spot : undefined} value={spot} min={spotRange.min} max={spotRange.max} step={1} display={num(spot, 0)} onChange={setSpot} />
      <SliderField label="Rate" definition="rate" reason={caseOn ? FORWARD_WHY.rate : undefined} value={ratePct} min={rateRange.min} max={rateRange.max} step={0.1} display={pct(ratePct / 100)} onChange={setRatePct} />
      <SliderField label="Dividend yield" definition="div" reason={caseOn ? FORWARD_WHY.div : undefined} value={divPct} min={divRange.min} max={divRange.max} step={0.1} display={pct(divPct / 100)} onChange={setDivPct} />
      <SliderField label="Days" definition="days" reason={caseOn ? FORWARD_WHY.days : undefined} value={days} min={daysRange.min} max={daysRange.max} step={1} display={`${days}d`} onChange={setDays} />
      <Guide
        purpose={[
          "This page computes the forward price, F = S·e^{(r−q)T}. That is the price for delivering the stock at expiry that leaves nobody with a free profit, once you count what the rate earns and what dividends pay out.",
          "It matters because options are priced off the forward, not the spot. The at-the-money strike sits at F, and every other page measures its strikes against it. Here you see what moves F: the rate pushes it up, dividends pull it down, and more days give both more time to work.",
        ]}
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
