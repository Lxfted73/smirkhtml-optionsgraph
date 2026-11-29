import { useEffect, useMemo, useRef, useState } from "react";
import { greeksDockParts } from "@/lib/dock-target";
import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  ChartDock,
  DockTarget,
  Guide,
  CaseSwitch,
  PageShell,
  GreeksPresetRow,
  PresetSlot,
  ReadoutPanel,
  SliderField,
  SmileChart,
  num,
  pct,
  useDeskModel,
} from "@/components/desk-ui";
import { InspectionSnapBar } from "@/components/inspection-snap";
import { ModeTabs, TypePanel, parseTypedNumber } from "@/components/type-panel";
import { HELD_FORMAT, heldForType, standardHeld } from "@/lib/type-held";
import { useTypeMode, useTypedGuess } from "@/lib/use-type-mode";
import { missToBand, typeOutputMessage } from "@/lib/type-mode";
import { typeChartLit } from "@/lib/chart-lit";
import { useCaseUrl } from "@/lib/use-case-url";
import { CASE_LEVELS } from "@/lib/case-number";
import {
  GREEK_DIGITS,
  GREEK_NAMES,
  GREEKS_HELD,
  GREEKS_LEVER_TRAVEL,
  greekAt,
  greeksCase,
  greeksScenario,
  greeksStart,
  greeksTaskLine,
  greeksTypeSteps,
  type GreeksLever,
} from "@/lib/greeks-cases";
import { BLACK76_TERM, DeeperNotes } from "@/components/deeper-notes";
import { normCdf } from "@/lib/black76";
import type { ReadoutId } from "@/lib/readouts";
import { GREEKS_TRAVEL, SMILE_OPEN, travelOf } from "@/lib/case-ranges";
import { GREEKS_WHY } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { GREEKS_HEADER, PAGE_EQUATIONS } from "@/lib/equations";
import { StrategiesLink } from "@/components/strategies-link";
import { STRATEGY_SECTIONS } from "@/lib/strategies";
import { DELTA_MONEYNESS_PROXY_NOTE, MONEYNESS_ONE_LINER } from "@/lib/moneyness";
import { PriceMoneynessLink } from "@/components/moneyness-link";
import { useDeskStore } from "@/lib/desk-store";
import {
  displayedSpotDeltaDiffers,
  isOnTarget,
  snapProbePct,
  snapTargetsInRange,
  visibleSnapTargets,
  type DeltaSnapTarget,
} from "@/lib/delta-snap";

export const Route = createFileRoute("/greeks")({ component: GreeksPage });

function GreeksPage() {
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
  const caseOn = useDeskStore((s) => s.caseOn.greeks);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  const caseId = useDeskStore((s) => s.greeksCase);
  const reroll = useDeskStore((s) => s.rerollGreeks);
  const setCaseNumber = useDeskStore((s) => s.setGreeksCase);
  const applyGreeksLevers = useDeskStore((s) => s.applyGreeksLevers);
  const live = greeksCase(caseId);
  const level = live.level;
  useCaseUrl(caseId, setCaseNumber, caseOn);
  const { mode, setMode, typed } = useTypeMode();
  const guess = useTypedGuess();
  useEffect(() => {
    guess.reset();
  }, [caseOn, caseId, guess.reset]);
  // Case on: a lever the case does not free is held (disabled, at GREEKS_HELD).
  const heldByCase = (lever: GreeksLever) => caseOn && !live.free.includes(lever);
  const caseRange = (lever: GreeksLever, open: { min: number; max: number }) =>
    caseOn ? GREEKS_LEVER_TRAVEL[lever].range : open;
  const strikeRange = travelOf(GREEKS_TRAVEL.strike, caseOn);
  const daysRange = caseRange("days", SMILE_OPEN.days);
  const volRange = caseRange("vol", SMILE_OPEN.vol);
  const slopeRange = caseRange("slope", SMILE_OPEN.slope);
  const convexityRange = SMILE_OPEN.convexity;
  useCaseClamp(caseOn, [
    { value: probePct, range: strikeRange, set: setProbePct },
    { value: days, range: daysRange, set: setDays },
    { value: atmPct, range: volRange, set: setAtmPct },
    { value: slope, range: slopeRange, set: setSlope },
  ]);
  useCaseClamp(false, [{ value: convexity, range: convexityRange, set: setConvexity }]);

  const [snapOn, setSnapOn] = useState(true);
  // Case on: every lever at the case (held ones at GREEKS_HELD, free ones at a seeded start outside
  // the band). Snap starts off so the reader moves on its own 0.5% stops, where the answer sits.
  useEffect(() => {
    if (!caseOn) return;
    const start = greeksStart(caseId);
    applyGreeksLevers({
      spot: GREEKS_HELD.spot,
      ratePct: GREEKS_HELD.ratePct,
      divPct: GREEKS_HELD.divPct,
      convexity: GREEKS_HELD.convexity,
      ...start,
    });
    setSnapOn(false);
  }, [caseOn, caseId, applyGreeksLevers]);
  const [snapLock, setSnapLock] = useState<string | null>(null);
  const [snapPulse, setSnapPulse] = useState(0);
  const [pulseOn, setPulseOn] = useState(false);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const snapInput = useMemo(
    () => ({
      forward: model.forward,
      time: model.time,
      atm: atmPct / 100,
      slope,
      convexity,
    }),
    [model.forward, model.time, atmPct, slope, convexity],
  );
  const snapTargets = useMemo(
    () => snapTargetsInRange(visibleSnapTargets(snapInput), strikeRange),
    [snapInput, strikeRange],
  );

  function pulseSnap() {
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    setSnapPulse((n) => n + 1);
    setPulseOn(true);
    pulseTimer.current = setTimeout(() => {
      setPulseOn(false);
      pulseTimer.current = null;
    }, 240);
  }

  useEffect(
    () => () => {
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
    },
    [],
  );

  function jumpToTarget(target: DeltaSnapTarget) {
    setProbePct(target.probePct);
    setSnapLock(target.id);
    pulseSnap();
  }

  function setInspectionPct(rawPct: number) {
    const clipped = Math.min(strikeRange.max, Math.max(strikeRange.min, rawPct));
    const { probePct: next, target } = snapProbePct(clipped, snapTargets, snapOn);
    const bounded = Math.min(strikeRange.max, Math.max(strikeRange.min, next));
    setProbePct(bounded);
    if (target) {
      setSnapLock(target.id);
      pulseSnap();
    } else {
      setSnapLock(null);
    }
  }

  function setInspectionStrike(strike: number) {
    if (!(model.forward > 0)) return;
    setInspectionPct((strike / model.forward) * 100);
  }

  useEffect(() => {
    if (!snapOn || !snapLock) return;
    const target = snapTargets.find((item) => item.id === snapLock);
    if (!target) {
      setSnapLock(null);
      return;
    }
    if (!isOnTarget(probePct, target)) setProbePct(target.probePct);
  }, [snapOn, snapLock, snapTargets, probePct, setProbePct]);

  const activeSnap = snapTargets.find((item) => isOnTarget(probePct, item)) ?? null;
  const spotCall = model.greeks.callDelta;
  const showSpotNote =
    activeSnap?.callDelta != null && displayedSpotDeltaDiffers(spotCall, activeSnap.callDelta);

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

  const rowValue = (metric: keyof typeof g) => g[metric];
  const typeFields = [
    { key: "strike", label: "K/F %", min: strikeRange.min, max: strikeRange.max, suffix: "%" },
    !heldByCase("days")
      ? { key: "days", label: "Days", min: daysRange.min, max: daysRange.max, suffix: "d" }
      : null,
    !heldByCase("vol")
      ? { key: "vol", label: "ATM vol %", min: volRange.min, max: volRange.max, suffix: "%" }
      : null,
    !heldByCase("slope")
      ? { key: "slope", label: "α (slope)", min: slopeRange.min, max: slopeRange.max, signed: true }
      : null,
  ].filter((field): field is NonNullable<typeof field> => Boolean(field));

  function submitGreeksGuess() {
    const next = { probePct, days, atmPct, slope };
    for (const field of typeFields) {
      const parsed = parseTypedNumber(guess.drafts[field.key] ?? "", field.min, field.max);
      if (typeof parsed === "string") {
        guess.setError(parsed);
        return;
      }
      if (field.key === "strike") next.probePct = parsed;
      else if (field.key === "days") next.days = parsed;
      else if (field.key === "vol") next.atmPct = parsed;
      else if (field.key === "slope") next.slope = parsed;
    }
    setProbePct(next.probePct);
    setDays(next.days);
    setAtmPct(next.atmPct);
    setSlope(next.slope);
    const rows = live.rows.map((row) => {
      const value = greekAt(row.metric, next);
      return { row, value, ...missToBand(value, row.low, row.high) };
    });
    const allInside = rows.every((r) => r.inside);
    const worst = rows.find((r) => !r.inside) ?? rows[rows.length - 1];
    const digits = GREEK_DIGITS[worst.row.metric];
    guess.push({
      message:
        (rows.length > 1 ? `${GREEK_NAMES[worst.row.metric]}: ` : "") +
        typeOutputMessage(
          worst.miss,
          allInside,
          { level, caseOn },
          {
            unit: "",
            digits,
            aLot: (worst.row.high - worst.row.low) * 3,
            aBit: worst.row.high - worst.row.low,
          },
        ),
      summary: rows.map((r) => r.value.toFixed(GREEK_DIGITS[r.row.metric])).join(" · "),
      inside: allInside,
    });
  }

  const liveInside = live.rows.every((row) => {
    const v = rowValue(row.metric);
    return v >= row.low && v <= row.high;
  });
  const inside = typed ? Boolean(guess.latest?.inside) : caseOn && liveInside;
  const lit = typeChartLit({ caseOn, typed, hasGuess: !guess.pending, dirty: guess.dirty, inside });

  return (
    <PageShell
      kicker="One strike"
      title="Greeks"
      formula={GREEKS_HEADER.parts}
      formulaNote={GREEKS_HEADER.note}
    >
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("greeks", !caseOn)} />
      </div>
      {caseOn ? (
        <div className="mb-3 grid grid-cols-5 gap-1" data-testid="greeks-levels">
          {CASE_LEVELS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => reroll(id)}
              className={
                "min-h-9 rounded-full border text-sm md:min-h-11 " +
                (id === level ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
              }
            >
              {id}0k
            </button>
          ))}
        </div>
      ) : null}
      {caseOn ? <ModeTabs mode={mode} onChange={setMode} compact /> : null}
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={() => reroll(level)}
          onEnter={setCaseNumber}
          scenario={greeksScenario(live)}
          task={greeksTaskLine(live)}
          rows={live.rows.map((row) => ({
            label: `${GREEK_NAMES[row.metric]} at the reader strike`,
            yours: typed && guess.pending ? row.low - (row.high - row.low) : rowValue(row.metric),
            yoursLabel: typed && guess.pending ? "—" : undefined,
            low: row.low,
            high: row.high,
            format: (value: number) => value.toFixed(GREEK_DIGITS[row.metric]),
          }))}
        />
      ) : null}
      <div>
        <ChartDock lit={lit} inside={inside} pulseKey={caseId}>
          <SmileChart
            compact
            snapTicks={snapTargets.map((item) => ({ strike: item.strike, label: item.tick }))}
            onSelectStrike={setInspectionStrike}
            snapPulse={pulseOn}
          />
          {caseOn ? (
            <DockTarget
              testId="greeks-dock-target"
              parts={greeksDockParts(live.rows, (m) => (typed && guess.pending ? null : rowValue(m)))}
            />
          ) : null}
          <p className="mt-0.5 text-xs text-muted md:text-sm" data-testid="greeks-probe-readout">
            K {num(model.probeStrike)} ({pct(probePct / 100, 1)} of F)
          </p>
          <InspectionSnapBar
            targets={snapTargets}
            activeId={activeSnap?.id ?? null}
            snapOn={snapOn}
            pulseKey={snapPulse}
            testIdPrefix="greeks"
            dense
            onToggle={() => setSnapOn((on) => !on)}
            onPick={jumpToTarget}
          >
            {showSpotNote && activeSnap?.callDelta != null ? (
              <p className="mt-1 text-sm text-muted" data-testid="greeks-spot-delta-note">
                The Delta row is spot delta, {"e^{−qT}·N(d1)"}. The {activeSnap.label} tick is set
                by forward delta (call N(d1) = {num(activeSnap.callDelta, 3)}), so the call row
                reads {num(spotCall, 3)}.
              </p>
            ) : null}
          </InspectionSnapBar>
        </ChartDock>
        {!caseOn ? (
          <PresetSlot caseOn={false}>
            <GreeksPresetRow />
          </PresetSlot>
        ) : null}
        <p className="mt-2 text-xs text-muted" data-testid="greeks-held">
          {caseOn ? "Held by the case: " : "Carried in, not moved here: "}Spot {num(spot, 0)} · Rate{" "}
          {pct(ratePct / 100)}/yr · Yield {pct(divPct / 100)}/yr · β {convexity.toFixed(2)}
          {caseOn ? "" : " (set spot, rate and yield on Forward or Price)"}.
        </p>
        {typed && caseOn ? (
          <TypePanel
            fields={typeFields}
            drafts={guess.drafts}
            onDraft={guess.onDraft}
            onSubmit={submitGreeksGuess}
            error={guess.error}
            latest={guess.latest}
            history={guess.history}
            band={{
              text: live.rows
                .map(
                  (row) =>
                    `${GREEK_NAMES[row.metric]} band ${row.low.toFixed(GREEK_DIGITS[row.metric])} to ${row.high.toFixed(GREEK_DIGITS[row.metric])}`,
                )
                .join(" · "),
            }}
            steps={greeksTypeSteps(live)}
            held={heldForType(
              [
                ...standardHeld({ spot, ratePct, divPct, days, volPct: atmPct }),
                { key: "slope", label: "α", value: HELD_FORMAT.plain(slope) },
                { key: "convexity", label: "β", value: HELD_FORMAT.plain(convexity) },
              ],
              typeFields.map((f) => f.key),
            )}
          />
        ) : (
          <>
            <div
              className="mt-2 rounded-card border border-dashed border-line px-3 pt-2"
              data-testid="greeks-probe-slider"
            >
              <p className="text-xs tracking-[0.16em] text-brass uppercase">
                Reader · moves the gold line, not the curve
              </p>
              <SliderField
                label="Read at strike (doesn't change the curve)"
                definition="strike"
                reason={caseOn ? GREEKS_WHY.strike : undefined}
                hint={
                  caseOn
                    ? "In a case this is one of your levers: the Greek on the card is read at this strike. Snap is off to start; turn it on to jump to ATM or a usual call delta."
                    : "Picks the strike every row below is read at. Snap pulls it to ATM or a usual call delta. It does not move the levers below."
                }
                value={probePct}
                min={strikeRange.min}
                max={strikeRange.max}
                step={0.5}
                display={`${probePct.toFixed(1)}% F`}
                onChange={setInspectionPct}
              />
            </div>
            <h3
              className="mt-3 text-xs tracking-[0.16em] text-brass uppercase"
              data-testid="greeks-levers"
            >
              Levers · these move the curve and the prices
            </h3>
            <SliderField
              label="Days to expiry"
              definition="days"
              disabled={heldByCase("days")}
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
              disabled={heldByCase("vol")}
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
              disabled={heldByCase("slope")}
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
              disabled={caseOn}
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
          </>
        )}
        <ReadoutPanel values={readouts} />
        {caseOn ? (
          <PresetSlot caseOn>
            <GreeksPresetRow />
          </PresetSlot>
        ) : null}
      </div>
      <Guide
        purpose={[
          "This page opens the formula at one strike. It shows every piece Black-76 uses to price that strike: its vol σ(K), d1, d2, the call and put prices, and the Greeks (delta, gamma, vega, theta, rho), each of which says how that price will change when one input moves.",
          "It matters because you can watch the parts of a price, and check put-call parity, C − P = DF·(F − K). Parity must hold whatever the smile looks like, so a gap means the call and put are using different forwards. Moving the strike shows how far from the forward you are in volatility units, and how the smile changes the vol you pay.",
        ]}
        steps={[
          "The horizontal axis is the strike, in dollars. The vertical axis is implied volatility. The gold curve is the smile. The dashed line is the forward.",
          "The vertical gold line is the strike you picked. The dashed ticks mark ATM (K = F) and the usual 10, 25, 50, 75 and 90 call deltas. Drag the graph, move the strike slider, or tap a chip. With snap on, the line pulls to the nearest tick. Snap does not move the other levers. Where the gold line crosses the curve is σ(K), the vol Black-76 uses for that strike. The panel below lists the price, the Greeks, the pieces inside the formula, and where the strike sits. Tap a row to open its definition, formula, units, and why it matters.",
          "Slide the strike left and it moves toward the downside, where skew makes the vol higher. 100% is at the money.",
          "Raise ATM vol and the whole smile lifts, so this strike’s σ(K) rises too. Drag α (slope) more negative and the left wing lifts. Drag β (curvature) up and both wings lift. More days does not change the smile σ(k) itself, but it does change d1, d2, the prices, and the Greeks.",
          "d1 and d2 say how far the strike sits from the forward, in volatility units. C−P and DF·(F−K) are the two sides of put-call parity. The gap should stay at zero. Parity does not care what the smile looks like.",
        ]}
        terms={[
          {
            term: "Tenor (from Forward)",
            def: "Time left until expiry. Here it is the Days lever; it changes d1, d2, the prices and the Greeks, not the smile σ(k).",
          },
          {
            term: "Vol σ (from Price)",
            def: "The yearly swing Black-76 prices with. Here each strike reads its own vol off the smile: σ(K).",
          },
          {
            term: "Delta (from Delta)",
            def: "How much the option moves for a small move in the forward. The snap ticks are named by forward call delta.",
          },
          {
            term: "Smile (from Smile)",
            def: "σ(k) = σATM + αk + βk², with k = ln(K/F). ATM vol sets the level, α the tilt, β the bend.",
          },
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
            term: "Snap ticks and spot delta",
            def: "The ticks are the same as on the Delta page: ATM is K = F, and 10, 25, 50, 75 and 90 are forward call deltas N(d1). This page’s Delta row is spot delta, e^{−qT}·N(d1), so a 25Δ tick can read a little under 0.250 when the dividend yield is not zero.",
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
            term: "At, in, and out of the money",
            def: MONEYNESS_ONE_LINER,
            after: (
              <>
                {" "}
                <PriceMoneynessLink />
              </>
            ),
          },
          {
            term: "Delta as a moneyness proxy",
            def: DELTA_MONEYNESS_PROXY_NOTE,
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
          <>
            <p className="mt-3 text-sm text-muted">
              Deeper notes, below the equations, walk through d1 on this strike and compare Black-76
              with Black–Scholes.
            </p>
            <p className="mt-3 text-sm text-muted">
              Spot delta is also the weight in a share hedge: how many options offset a block of
              stock, and why that count moves. <StrategiesLink hash={STRATEGY_SECTIONS.delta} />
            </p>
          </>
        }
        equations={PAGE_EQUATIONS.greeks}
      />
      <DeeperNotes
        forward={model.forward}
        strike={model.probeStrike}
        vol={p.vol}
        time={model.time}
        spot={spot}
        rate={ratePct / 100}
        dividend={divPct / 100}
      />
    </PageShell>
  );
}
