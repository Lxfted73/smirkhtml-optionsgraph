import { createFileRoute } from "@tanstack/react-router";
import {
  ChartDock,
  Guide,
  CaseSwitch,
  PageShell,
  ProbePresetRow,
  ReadoutPanel,
  SliderField,
  SmileChart,
  num,
  pct,
  useDeskModel,
} from "@/components/desk-ui";
import { BLACK76_TERM, DeeperNotes } from "@/components/deeper-notes";
import { normCdf } from "@/lib/black76";
import type { ReadoutId } from "@/lib/readouts";
import { PROBE_TRAVEL, SMILE_OPEN, travelOf } from "@/lib/case-ranges";
import { PROBE_WHY } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { useDeskStore } from "@/lib/desk-store";

export const Route = createFileRoute("/probe")({ component: ProbePage });

function ProbePage() {
  const model = useDeskModel();
  const probePct = useDeskStore((s) => s.probePct);
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const days = useDeskStore((s) => s.days);
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const convexity = useDeskStore((s) => s.convexity);
  const setProbePct = useDeskStore((s) => s.setProbePct);
  const setDays = useDeskStore((s) => s.setDays);
  const setAtmPct = useDeskStore((s) => s.setAtmPct);
  const setSlope = useDeskStore((s) => s.setSlope);
  const setConvexity = useDeskStore((s) => s.setConvexity);
  const caseOn = useDeskStore((s) => s.caseOn.probe);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  const strikeRange = travelOf(PROBE_TRAVEL.strike, caseOn);
  const daysRange = SMILE_OPEN.days;
  const volRange = SMILE_OPEN.vol;
  const slopeRange = SMILE_OPEN.slope;
  const convexityRange = SMILE_OPEN.convexity;
  useCaseClamp(caseOn, [{ value: probePct, range: strikeRange, set: setProbePct }]);
  useCaseClamp(false, [
    { value: days, range: daysRange, set: setDays },
    { value: atmPct, range: volRange, set: setAtmPct },
    { value: slope, range: slopeRange, set: setSlope },
    { value: convexity, range: convexityRange, set: setConvexity },
  ]);

  const p = model.probe;
  const g = model.greeks;
  const one = (text: string) => [{ text }];
  const both = (call: string, put: string) => [
    { label: "Call", text: call },
    { label: "Put", text: put },
  ];
  const readouts: Record<ReadoutId, { label?: string; text: string }[]> = {
    call: one(num(p.call, 3)),
    put: one(num(p.put, 3)),
    parity: one(num(model.parityLeft - model.parityRight, 4)),
    delta: both(num(g.callDelta, 3), num(g.putDelta, 3)),
    gamma: one(num(g.gamma, 4)),
    vega: one(num(g.vega, 3)),
    theta: both(num(g.callTheta, 3), num(g.putTheta, 3)),
    rho: both(num(g.callRho, 3), num(g.putRho, 3)),
    d1: one(num(p.d1, 3)),
    d2: one(num(p.d2, 3)),
    nd1: one(num(normCdf(p.d1), 3)),
    nd2: one(num(normCdf(p.d2), 3)),
    forward: one(num(model.forward)),
    kOverF: one(`${num(model.probeStrike / model.forward, 3)} (${probePct.toFixed(1)}%)`),
    logK: one(num(model.probeK, 3)),
    iv: one(pct(p.vol)),
    time: one(`${num(model.time, 3)} y (${num(model.time * 365, 0)}d)`),
    df: one(num(model.df, 4)),
  };

  return (
    <PageShell kicker="One strike" title="Probe" formula="C − P = e^(−rT) · (F − K)">
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("probe", !caseOn)} />
      </div>
      <div>
        <ChartDock>
          <SmileChart />
        </ChartDock>
        <ProbePresetRow />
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
        <SliderField
          label="Days to expiry"
          definition="days"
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
          value={atmPct}
          min={volRange.min}
          max={volRange.max}
          step={0.5}
          display={pct(atmPct / 100)}
          onChange={setAtmPct}
        />
        <SliderField
          label="α (slope)"
          definition="slope"
          value={slope}
          min={slopeRange.min}
          max={slopeRange.max}
          step={0.01}
          display={slope.toFixed(2)}
          onChange={setSlope}
        />
        <SliderField
          label="β (curvature)"
          definition="convexity"
          value={convexity}
          min={convexityRange.min}
          max={convexityRange.max}
          step={0.01}
          display={convexity.toFixed(2)}
          onChange={setConvexity}
        />
        <p className="text-sm text-muted">
          K {num(model.probeStrike)} · ln(K/F) {num(model.probeK, 3)} · K/S{" "}
          {num(model.probeStrike / spot, 3)}
        </p>
        <ReadoutPanel values={readouts} />
      </div>
      <Guide
        purpose={[
          "This page opens the formula at one strike. It shows every piece Black-76 uses to price that strike: its vol σ(K), d1, d2, the call and put prices, and the Greeks (delta, gamma, vega, theta, rho), each of which says how that price will change when one input moves.",
          "It matters because you can watch the parts of a price, and check put-call parity, C − P = DF·(F − K). Parity must hold whatever the smile looks like, so a gap means the call and put are using different forwards. Moving the strike shows how far from the forward you are in volatility units, and how the smile changes the vol you pay.",
        ]}
        steps={[
          "The horizontal axis is the strike, in dollars. The vertical axis is implied volatility. The gold curve is the smile. The dashed line is the forward.",
          "The vertical gold line is the strike you picked. Where it crosses the curve is σ(K), the vol Black-76 uses for that strike. The panel below lists the price, the Greeks, the pieces inside the formula, and where the strike sits. Tap a row to open its definition, formula, units, and why it matters.",
          "Slide the strike left and it moves toward the downside, where skew makes the vol higher. 100% is at the money.",
          "Raise ATM vol and the whole smile lifts, so this strike’s σ(K) rises too. Drag α (slope) more negative and the left wing lifts. Drag β (curvature) up and both wings lift. More days does not change the smile σ(k) itself, but it does change d1, d2, the prices, and the Greeks.",
          "d1 and d2 say how far the strike sits from the forward, in volatility units. C−P and DF·(F−K) are the two sides of put-call parity. The gap should stay at zero. Parity does not care what the smile looks like.",
        ]}
        terms={[
          BLACK76_TERM,
          {
            term: "d1 and d2",
            def: "d1 = [ln(F/K) + ½σ²T] / (σ√T), and d2 = d1 − σ√T. A larger d1 means the call is further in the money.",
          },
          { term: "Discount", def: "DF = exp(−rT). One dollar paid at expiry is worth DF today." },
          {
            term: "Greeks",
            def: "Delta, gamma, theta and rho are written against spot S, with the vol at this strike held fixed while each is taken (sticky strike). Vega is per vol point, theta per calendar day, rho per 1% of rate. The unit tests check each against a finite difference of the price.",
          },
          {
            term: "Parity",
            def: "C − P = DF·(F − K). If the gap is not zero, the two prices are not using the same forward.",
          },
          {
            term: "K/S versus K/F",
            def: "Spot moneyness uses today’s price. Forward moneyness uses F. This page’s slider is K/F.",
          },
          {
            term: "α (slope)",
            def: "Vol added per unit of k = ln(K/F). Negative α is a smirk: puts richer than calls.",
          },
          {
            term: "β (curvature)",
            def: "The curvature of the smile in k. A positive β lifts both wings.",
          },
        ]}
        afterDefinitions={
          <p className="mt-3 text-sm text-muted">
            Deeper notes, below the equations, walk through d1 on this strike and compare Black-76
            with Black–Scholes.
          </p>
        }
        equations={PAGE_EQUATIONS.probe}
      />
      <DeeperNotes forward={model.forward} strike={model.probeStrike} vol={p.vol} time={model.time} spot={spot} rate={ratePct / 100} dividend={divPct / 100} />
    </PageShell>
  );
}
