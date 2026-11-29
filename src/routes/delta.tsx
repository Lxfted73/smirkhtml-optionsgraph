import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  ChartDock,
  DeltaChart,
  DeltaPresetRow,
  Guide,
  CaseSwitch,
  PageShell,
  SliderField,
  num,
  pct,
  useDeskModel,
} from "@/components/desk-ui";
import { ModeTabs, TypePanel, parseTypedNumber } from "@/components/type-panel";
import { deltaStrikes, forwardPrice } from "@/lib/black76";
import { useTypeMode, useTypedGuess } from "@/lib/use-type-mode";
import { missToBand, typeOutputMessage } from "@/lib/type-mode";
import { deltaTypeSteps } from "@/lib/page-type-steps";
import { DELTA_CASE, deltaRange, type DeltaLeverKey, type PriceLevelId } from "@/lib/case-ranges";
import { deltaWhy } from "@/lib/case-reasons";
import { useCaseUrl } from "@/lib/use-case-url";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { deltaCase } from "@/lib/cases";
import { deltaStart } from "@/lib/case-starts";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { BLACK76_TERM, ProbeDeeperLink } from "@/components/deeper-notes";
import { useDeskStore } from "@/lib/desk-store";
import { isOnTarget, snapProbePct, visibleSnapTargets, type DeltaSnapTarget } from "@/lib/delta-snap";

const CHIP_ORDER = ["call-10", "call-25", "call-50", "atm", "call-75", "call-90"];


export const Route = createFileRoute("/delta")({ component: DeltaPage });

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

const TASK: Record<PriceLevelId, string> = {
  1: "Only ATM vol moves. Days and slope are held. Put the 25-delta put on the band. The number is the strike divided by the forward.",
  2: "ATM vol and days move. Slope is held. Put the 25-delta put on the band. The number is the strike divided by the forward.",
  3: "ATM vol, days, and slope all move. Put the 25-delta put on the band. The number is the strike divided by the forward.",
  4: "All three move, over wider ranges. A rare but plausible setup: vol and slope sit about 2 standard deviations from normal. Put the 25-delta put on the band. The number is the strike divided by the forward.",
  5: "All three move over their widest case ranges. A rarer but plausible setup: vol and slope sit about 3 standard deviations from normal. Put the 25-delta put on the band. The number is the strike divided by the forward.",
};

function DeltaPage() {
  const model = useDeskModel();
  const days = useDeskStore((s) => s.days);
  const atmPct = useDeskStore((s) => s.atmPct);
  const slope = useDeskStore((s) => s.slope);
  const setDays = useDeskStore((s) => s.setDays);
  const setAtmPct = useDeskStore((s) => s.setAtmPct);
  const setSlope = useDeskStore((s) => s.setSlope);
  const applyDeltaLevers = useDeskStore((s) => s.applyDeltaLevers);
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const convexity = useDeskStore((s) => s.convexity);
  const probePct = useDeskStore((s) => s.probePct);
  const setProbePct = useDeskStore((s) => s.setProbePct);
  const [snapOn, setSnapOn] = useState(true);
  const [snapLock, setSnapLock] = useState<string | null>(null);
  const [snapPulse, setSnapPulse] = useState(0);
  const [pulseOn, setPulseOn] = useState(false);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { mode, setMode, typed } = useTypeMode();
  const guess = useTypedGuess();
  const caseId = useDeskStore((s) => s.deltaCase);
  const reroll = useDeskStore((s) => s.rerollDelta);
  const setCaseNumber = useDeskStore((s) => s.setDeltaCase);
  const band = deltaCase(caseId);
  const level = band.level;
  const caseOn = useDeskStore((s) => s.caseOn.delta);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  useCaseUrl(caseId, setCaseNumber, caseOn);
  useEffect(() => {
    guess.reset();
  }, [caseOn, caseId, guess.reset]);

  // Case on: a lever the case does not free is held. Case off: open travel, nothing held.
  const heldByCase = (key: DeltaLeverKey) => caseOn && !DELTA_CASE[level][key];
  const range = (key: DeltaLeverKey) =>
    heldByCase(key) ? deltaRange(level, key, false) : deltaRange(level, key, caseOn);
  const why = (key: DeltaLeverKey) => (caseOn ? deltaWhy(level, key) : undefined);
  const daysRange = range("days");
  const volRange = range("vol");
  const slopeRange = range("slope");
  useCaseClamp(caseOn, [
    { value: days, range: daysRange, set: setDays },
    { value: atmPct, range: volRange, set: setAtmPct },
    { value: slope, range: slopeRange, set: setSlope },
  ]);

  // Case on: held levers at the case constants, free levers at a seeded start outside the band.
  useEffect(() => {
    if (!caseOn) return;
    applyDeltaLevers(deltaStart(caseId));
  }, [caseOn, caseId, applyDeltaLevers]);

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
  const snapTargets = useMemo(() => visibleSnapTargets(snapInput), [snapInput]);

  function pulseSnap() {
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    setSnapPulse((n) => n + 1);
    setPulseOn(true);
    pulseTimer.current = setTimeout(() => {
      setPulseOn(false);
      pulseTimer.current = null;
    }, 240);
  }

  useEffect(() => () => {
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
  }, []);

  function jumpToTarget(target: DeltaSnapTarget) {
    setProbePct(target.probePct);
    setSnapLock(target.id);
    pulseSnap();
  }

  function setInspectionPct(rawPct: number) {
    const { probePct: next, target } = snapProbePct(rawPct, snapTargets, snapOn);
    setProbePct(next);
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
  const moneyness = model.marks.putStrike / model.forward;

  const typeFields = [
    !heldByCase("days") ? { key: "days", label: "Days", min: daysRange.min, max: daysRange.max, suffix: "d" } : null,
    !heldByCase("vol") ? { key: "vol", label: "ATM vol %", min: volRange.min, max: volRange.max, suffix: "%" } : null,
    !heldByCase("slope") ? { key: "slope", label: "α (slope)", min: slopeRange.min, max: slopeRange.max } : null,
  ].filter((field): field is NonNullable<typeof field> => Boolean(field));

  function submitDeltaGuess() {
    const next = { days, atmPct, slope };
    for (const field of typeFields) {
      const parsed = parseTypedNumber(guess.drafts[field.key] ?? "", field.min, field.max);
      if (typeof parsed === "string") {
        guess.setError(parsed);
        return;
      }
      if (field.key === "vol") next.atmPct = parsed;
      else if (field.key === "days") next.days = parsed;
      else if (field.key === "slope") next.slope = parsed;
    }
    applyDeltaLevers(next);
    const time = next.days / 365;
    const forward = forwardPrice(spot, ratePct / 100, divPct / 100, time);
    const marks = deltaStrikes(forward, time, next.atmPct / 100, next.slope, convexity, 0.25);
    const ratio = marks.putStrike / forward;
    if (!caseOn) {
      guess.push({ message: `25Δ put at ${pct(ratio, 1)} of F.`, summary: pct(ratio, 1), inside: false });
      return;
    }
    const { miss, inside } = missToBand(ratio, band.low, band.high);
    guess.push({
      message: typeOutputMessage(miss, inside, { level, caseOn }, { unit: "in K/F", digits: 3, aLot: 0.05, aBit: 0.015 }),
      summary: pct(ratio, 1),
      inside,
    });
  }

  const steps = deltaTypeSteps({
    days: heldByCase("days") ? days : undefined,
    atmPct: heldByCase("vol") ? atmPct : undefined,
    slope: heldByCase("slope") ? slope : undefined,
    free: typeFields.map((field) => field.label),
  });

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
        <div className="mb-3 grid grid-cols-5 gap-1">
          {LEVELS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => reroll(id)}
              className={
                "min-h-11 rounded-full border text-sm " +
                (id === level ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
              }
            >
              {id}0k
            </button>
          ))}
        </div>
      ) : null}
      <ModeTabs mode={mode} onChange={setMode} />
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={() => reroll(level)}
          onEnter={setCaseNumber}
          task={TASK[level]}
          rows={[
            {
              label: "25Δ put",
              yours: typed && guess.pending ? band.low - 0.01 : moneyness,
              low: band.low,
              high: band.high,
              format: (value) => pct(value, 1),
              yoursLabel: typed && guess.pending ? "—" : undefined,
            },
          ]}
        />
      ) : null}
      <div>
        <ChartDock>
          <DeltaChart
            snapTicks={snapTargets.map((item) => ({ strike: item.strike, label: item.label }))}
            onSelectStrike={setInspectionStrike}
            snapPulse={pulseOn}
          />
          <p className="mt-1 text-sm text-muted" data-testid="delta-probe-readout">
            Inspection K {num(model.probeStrike)} ({pct(probePct / 100, 1)} of F) · call Δ {model.probe.forwardCallDelta.toFixed(3)} · put Δ {model.probe.forwardPutDelta.toFixed(3)}
            {snapOn && activeSnap ? ` · snapped to ${activeSnap.label}` : activeSnap ? ` · on ${activeSnap.label}` : ""}
          </p>
          <DeltaSnapBar
            targets={snapTargets}
            allIds={CHIP_ORDER}
            activeId={activeSnap?.id ?? null}
            snapOn={snapOn}
            pulseKey={snapPulse}
            onToggle={() => setSnapOn((on) => !on)}
            onPick={jumpToTarget}
          />
        </ChartDock>
        <p className="mt-1 text-sm text-muted">
          25Δ put {num(model.marks.putStrike)} · 25Δ call {num(model.marks.callStrike)}
        </p>
        <div className="mt-2" data-testid="delta-probe-slider">
          <SliderField
            label="Inspection strike"
            definition="strike"
            hint="Readout only. This does not change the case levers or the 25Δ put answer."
            value={probePct}
            min={70}
            max={130}
            step={0.1}
            display={`${pct(probePct / 100, 1)} of F`}
            onChange={setInspectionPct}
          />
        </div>
        <DeltaPresetRow />
        {typed ? (
          <TypePanel
            fields={typeFields}
            drafts={guess.drafts}
            onDraft={guess.onDraft}
            onSubmit={submitDeltaGuess}
            error={guess.error}
            latest={guess.latest}
            history={guess.history}
            band={caseOn ? { text: `Band ${pct(band.low, 1)} to ${pct(band.high, 1)}` } : undefined}
            steps={steps}
          />
        ) : (
        <div className="mt-2">
          <SliderField
            label="Days"
            definition="days"
            reason={why("days")}
            disabled={heldByCase("days")}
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
            reason={why("vol")}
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
            reason={why("slope")}
            disabled={heldByCase("slope")}
            hint="Skew moves the 25Δ strikes."
            value={slope}
            min={slopeRange.min}
            max={slopeRange.max}
            step={0.01}
            display={slope.toFixed(2)}
            onChange={setSlope}
          />
        </div>
        )}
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
          "A more negative α (slope) does not rewrite the delta formula. It changes which strike has 25 delta, because that strike’s own vol changed.",
          "The dashed vertical ticks mark ATM (K = F) and the usual 10, 25, 50, 75 and 90 call deltas. The solid gold line is an inspection strike: drag the graph, move the strike slider, or tap a chip. With snap on, the line pulls to the nearest tick. Snap does not move the case levers.",
        ]}
        terms={[
          BLACK76_TERM,
          {
            term: "Forward call delta",
            def: "How much the call price changes for a $1 change in the forward, per share. This app uses N(d1), not the discounted e^{−rT}N(d1). A reading of 0.40 means the call gains about $0.40 if the forward rises $1, a rough 40% guide to finishing in the money, and a hedge of about 0.40 shares per option. Black-76 is written in F, so this is a forward delta; spot delta is this times exp(−qT).",
          },
          {
            term: "Forward put delta",
            def: "−N(−d1). How much the put price changes for a $1 change in the forward, per share.",
          },
          {
            term: "Spot delta",
            def: "Forward delta times exp(−qT). That is the change in price for a $1 move in the spot.",
          },
          {
            term: "25Δ put",
            def: "The strike where put forward delta is −0.25. It sits below the forward.",
          },
          {
            term: "50Δ and ATM",
            def: "ATM is K = F. A 50-delta call sits at K = F·exp(½σ²T), a little above the forward, so the two ticks are close but not the same. A 25Δ call is the same strike as a 75Δ put. At K = F the call’s forward delta is a little above 0.50 (often about 0.51), but that is not a 51% chance of finishing in the money — N(d2) is a little below 0.50. Rates and dividends only change this if ATM is taken as K = S. See Deeper notes on Probe.",
          },
        ]}
        afterDefinitions={<ProbeDeeperLink />}
        equations={PAGE_EQUATIONS.delta}
      />
    </PageShell>
  );
}

function DeltaSnapBar({
  targets,
  allIds,
  activeId,
  snapOn,
  pulseKey,
  onToggle,
  onPick,
}: {
  targets: DeltaSnapTarget[];
  allIds: string[];
  activeId: string | null;
  snapOn: boolean;
  pulseKey: number;
  onToggle: () => void;
  onPick: (target: DeltaSnapTarget) => void;
}) {
  const byId = new Map(targets.map((item) => [item.id, item]));
  return (
    <div className="mt-2" data-testid="delta-snap-bar">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">Jump to a usual delta</p>
        <button
          type="button"
          data-testid="delta-snap-toggle"
          aria-pressed={snapOn}
          onClick={onToggle}
          className={
            "min-h-11 rounded-full border px-3 text-sm " +
            (snapOn ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
          }
        >
          {snapOn ? "Snap on" : "Snap off"}
        </button>
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        {allIds.map((id) => {
          const target = byId.get(id);
          const on = target != null && activeId === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`delta-snap-chip-${id}`}
              disabled={!target}
              aria-pressed={on}
              onClick={() => target && onPick(target)}
              className={
                "min-h-11 min-w-14 flex-1 rounded-full border px-2 text-sm " +
                (on
                  ? "border-brass bg-brass text-bg"
                  : target
                    ? "border-line bg-raised text-fg"
                    : "cursor-not-allowed border-line bg-raised text-muted opacity-40")
              }
            >
              {target?.label ?? chipFallback(id)}
            </button>
          );
        })}
      </div>
      <p
        key={pulseKey}
        data-testid="delta-snap-status"
        className={"mt-1 min-h-5 text-sm text-brass " + (pulseKey ? "snap-tick" : "")}
      >
        {snapOn && activeId
          ? `Snapped to ${byId.get(activeId)?.label ?? ""}`
          : snapOn
            ? "Drag or slide to a tick to snap."
            : activeId
              ? `On ${byId.get(activeId)?.label ?? ""} · free selection.`
              : "Free selection."}
      </p>
      {activeId === "atm" || activeId === "call-50" ? (
        <p className="mt-1 text-sm text-muted" data-testid="delta-atm-chance-note">
          ATM delta is a little above 0.50, but that is not a 51% chance of finishing in the money.{" "}
          <ProbeDeeperLink hash="deeper-notes-atm" inline />
        </p>
      ) : null}
    </div>
  );
}

function chipFallback(id: string): string {
  if (id === "atm") return "ATM";
  const n = id.replace("call-", "");
  return `${n}Δ`;
}
