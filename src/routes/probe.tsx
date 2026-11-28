import { createFileRoute } from "@tanstack/react-router";
import { Guide, CaseSwitch, PageShell, SliderField, num, pct, useDeskModel } from "@/components/desk-ui";
import { PROBE_TRAVEL, travelOf } from "@/lib/case-ranges";
import { PROBE_WHY } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { useDeskStore } from "@/lib/desk-store";

export const Route = createFileRoute("/probe")({ component: ProbePage });

function ProbePage() {
  const model = useDeskModel();
  const probePct = useDeskStore((s) => s.probePct);
  const spot = useDeskStore((s) => s.spot);
  const setProbePct = useDeskStore((s) => s.setProbePct);
  const caseOn = useDeskStore((s) => s.caseOn.probe);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  const strikeRange = travelOf(PROBE_TRAVEL.strike, caseOn);
  useCaseClamp(caseOn, [{ value: probePct, range: strikeRange, set: setProbePct }]);

  return (
    <PageShell kicker="One strike" title="Probe" formula="C − P = e^(−rT) · (F − K)">
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("probe", !caseOn)} />
      </div>
      <SliderField
        label="Strike, percent of forward"
        definition="strike"
        reason={caseOn ? PROBE_WHY.strike : undefined}
        value={probePct}
        min={strikeRange.min}
        max={strikeRange.max}
        step={0.5}
        display={`${probePct.toFixed(1)}% F`}
        onChange={setProbePct}
      />
      <p className="text-sm text-muted">
        K {num(model.probeStrike)} · ln(K/F) {num(model.probeK, 3)} · K/S {num(model.probeStrike / spot, 3)}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
        <Cell k="σ(K)" v={pct(model.probe.vol)} />
        <Cell k="d1" v={num(model.probe.d1, 3)} />
        <Cell k="d2" v={num(model.probe.d2, 3)} />
        <Cell k="Call" v={num(model.probe.call, 3)} />
        <Cell k="Put" v={num(model.probe.put, 3)} />
        <Cell k="C − P" v={num(model.parityLeft, 3)} />
        <Cell k="DF·(F−K)" v={num(model.parityRight, 3)} />
        <Cell k="Parity gap" v={num(model.parityLeft - model.parityRight, 4)} />
        <Cell k="Spot call Δ" v={num(model.probe.spotCallDelta, 3)} />
        <Cell k="Spot put Δ" v={num(model.probe.spotPutDelta, 3)} />
        <Cell k="Fwd call Δ" v={num(model.probe.forwardCallDelta, 3)} />
        <Cell k="Fwd put Δ" v={num(model.probe.forwardPutDelta, 3)} />
      </dl>
      <Guide
        purpose={[
          "This page opens the formula at one strike. It shows every piece Black-76 uses to price that strike: its vol σ(K), d1, d2, the call and put prices, and the deltas.",
          "It matters because you can watch the parts of a price, and check put-call parity, C − P = DF·(F − K). Parity must hold whatever the smile looks like, so a gap means the call and put are using different forwards. Moving the strike shows how far from the forward you are in volatility units, and how the smile changes the vol you pay.",
        ]}
        steps={[
          "The slider picks one strike as a percent of the forward. 100% is at the money. 90% is the downside strike used for skew.",
          "σ(K) is the smile at that strike. d1 and d2 say how far it sits from the forward, in volatility units.",
          "Call and put are the Black-76 prices using that one σ(K).",
          "C−P and DF·(F−K) are the two sides of put-call parity. The gap should stay at zero. Parity does not care what the smile looks like.",
        ]}
        terms={[
          { term: "d1 and d2", def: "d1 = [ln(F/K) + ½σ²T] / (σ√T), and d2 = d1 − σ√T. A larger d1 means the call is further in the money." },
          { term: "Discount", def: "DF = exp(−rT). One dollar paid at expiry is worth DF today." },
          { term: "Parity", def: "C − P = DF·(F − K). If the gap is not zero, the two prices are not using the same forward." },
          { term: "K/S versus K/F", def: "Spot moneyness uses today’s price. Forward moneyness uses F. This page’s slider is K/F." },
        ]}
      />
    </PageShell>
  );
}

function Cell({ k, v }: { k: string; v: string }) {
  return (
    <div className="border-b border-line pb-2">
      <dt className="text-xs text-muted">{k}</dt>
      <dd className="font-serif text-2xl tabular-nums text-fg">{v}</dd>
    </div>
  );
}
