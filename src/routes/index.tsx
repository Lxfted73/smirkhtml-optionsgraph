import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  ChartDock,
  CaseSwitch,
  ForwardChart,
  ForwardPresetRow,
  PresetSlot,
  Guide,
  HoldSwitch,
  PageShell,
  SliderField,
  num,
  pct,
  useDeskModel,
} from "@/components/desk-ui";
import {
  FORWARD_HELD,
  NORMAL,
  forwardSteps,
  forwardRange,
  type ForwardLeverKey,
  type PriceLevelId,
} from "@/lib/case-ranges";
import { forwardWhy } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { forwardLiveCase, forwardLiveStart } from "@/lib/case-live";
import { forwardCaseStory } from "@/lib/case-stories";
import { typeChartLit } from "@/lib/chart-lit";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { MONEYNESS_ONE_LINER } from "@/lib/moneyness";
import { PriceMoneynessLink } from "@/components/moneyness-link";
import { useDeskStore } from "@/lib/desk-store";
import { useCaseUrl } from "@/lib/use-case-url";
import { ModeTabs, TypePanel, parseTypedNumber } from "@/components/type-panel";
import { heldForType, standardHeld } from "@/lib/type-held";
import { forwardPrice } from "@/lib/black76";
import { useTypeMode, useTypedGuess } from "@/lib/use-type-mode";
import { missToBand, typeOutputMessage } from "@/lib/type-mode";
import { forwardTypeSteps } from "@/lib/page-type-steps";
import { carryLine, carryLineGeneral } from "@/lib/forward-carry";
import { forwardHeldByCase, forwardTaskLine } from "@/lib/forward-view";

export const Route = createFileRoute("/")({ component: ForwardPage });

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];


const SWITCHES: { key: ForwardLeverKey; label: string }[] = [
  { key: "spot", label: "Spot" },
  { key: "days", label: "Days" },
  { key: "rate", label: "Rate" },
  { key: "div", label: "Div" },
];

function ForwardPage() {
  const model = useDeskModel();
  const caseId = useDeskStore((s) => s.forwardCase);
  const reroll = useDeskStore((s) => s.rerollForward);
  const setCaseNumber = useDeskStore((s) => s.setForwardCase);
  const spot = useDeskStore((s) => s.spot);
  const ratePct = useDeskStore((s) => s.ratePct);
  const divPct = useDeskStore((s) => s.divPct);
  const days = useDeskStore((s) => s.days);
  const setSpot = useDeskStore((s) => s.setSpot);
  const setRatePct = useDeskStore((s) => s.setRatePct);
  const setDivPct = useDeskStore((s) => s.setDivPct);
  const setDays = useDeskStore((s) => s.setDays);
  const applyForwardLevers = useDeskStore((s) => s.applyForwardLevers);
  const live = forwardLiveCase(caseId);
  const band = live;
  const level = band.level;
  const caseOn = useDeskStore((s) => s.caseOn.forward);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  useCaseUrl(caseId, setCaseNumber, caseOn);
  const [manual, setManual] = useState<ForwardLeverKey[]>([]);
  const { mode, setMode, typed } = useTypeMode();
  const guess = useTypedGuess();
  useEffect(() => {
    guess.reset();
  }, [caseOn, caseId, guess.reset]);

  // Case on: a lever the case does not free is held. Case off: only what you hold yourself.
  const heldByCase = (key: ForwardLeverKey) => {
    if (!caseOn) return false;
    return forwardHeldByCase(level, live, key);
  };
  const freeKeys = (["spot", "days", "rate", "div"] as const).filter((key) => !heldByCase(key));
  const heldAt = (key: ForwardLeverKey): string => {
    if (key === "spot") return String(live.locks.spot ?? FORWARD_HELD.spot);
    if (key === "rate") return `${live.locks.ratePct ?? FORWARD_HELD.ratePct}%`;
    if (key === "div") return `${live.locks.divPct ?? FORWARD_HELD.divPct}%`;
    return `${live.locks.days ?? days} days`;
  };
  const isHeld = (key: ForwardLeverKey) => (caseOn ? heldByCase(key) : manual.includes(key));
  const range = (key: ForwardLeverKey) =>
    heldByCase(key) ? forwardRange(level, key, false) : forwardRange(level, key, caseOn);
  const steps = forwardSteps(level, caseOn);
  const rateDigits = steps.rate < 0.1 ? 2 : 1;

  useCaseClamp(caseOn, [
    { value: spot, range: range("spot"), set: setSpot },
    { value: ratePct, range: range("rate"), set: setRatePct },
    { value: divPct, range: range("div"), set: setDivPct },
    { value: days, range: range("days"), set: setDays },
  ]);

  // Case on: place held levers at the case constants and free levers at a
  // seeded start that is outside the match band. Case off: leave the levers alone
  // (a teaching preset may have just set them).
  useEffect(() => {
    if (!caseOn) return;
    applyForwardLevers(forwardLiveStart(caseId));
  }, [caseOn, caseId, applyForwardLevers]);

  function toggleHold(key: ForwardLeverKey) {
    if (caseOn) return;
    setManual((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : [...current, key],
    );
  }

  const why = (key: ForwardLeverKey) => (caseOn ? forwardWhy(level, key) : undefined);

  const typeFields = (
    [
      ["spot", "Spot", range("spot")],
      ["days", "Days", range("days")],
      ["rate", "Rate %", range("rate")],
      ["div", "Dividend yield %", range("div")],
    ] as const
  )
    .filter(([key]) => !isHeld(key))
    .map(([key, label, travel]) => ({
      key,
      label,
      min: travel.min,
      max: travel.max,
      suffix: key === "days" ? "d" : key === "spot" ? "" : "%",
    }));

  function submitForwardGuess() {
    const next = { spot, ratePct, divPct, days };
    for (const field of typeFields) {
      const parsed = parseTypedNumber(guess.drafts[field.key] ?? "", field.min, field.max);
      if (typeof parsed === "string") {
        guess.setError(parsed);
        return;
      }
      if (field.key === "rate") next.ratePct = parsed;
      else if (field.key === "div") next.divPct = parsed;
      else if (field.key === "spot") next.spot = parsed;
      else if (field.key === "days") next.days = parsed;
    }
    applyForwardLevers(next);
    const value = forwardPrice(next.spot, next.ratePct / 100, next.divPct / 100, next.days / 365);
    if (!caseOn) {
      guess.push({ message: `Forward ${num(value)}.`, summary: num(value), inside: false });
      return;
    }
    const { miss, inside } = missToBand(value, band.low, band.high);
    guess.push({
      message: typeOutputMessage(miss, inside, { level, caseOn }, { unit: "dollars", digits: 2, aLot: 2, aBit: 0.5 }),
      summary: num(value),
      inside,
    });
  }

  const typeSteps = forwardTypeSteps({
    spot,
    days: isHeld("days") ? days : undefined,
    ratePct: isHeld("rate") ? ratePct : undefined,
    divPct: isHeld("div") ? divPct : undefined,
    free: typeFields.map((field) => field.label),
  });

  const inside = typed
    ? Boolean(guess.latest?.inside)
    : caseOn && model.forward >= band.low && model.forward <= band.high;
  const lit = typeChartLit({
    caseOn,
    typed,
    hasGuess: !guess.pending,
    dirty: guess.dirty,
    inside,
  });

  return (
    <PageShell kicker="Where the center sits" title="Forward" formula="F = S · exp((r − q) · T)">
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("forward", !caseOn)} />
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
      <p className="mb-2 text-sm text-muted">
        Held levers stay where they are while you move the others. Tap one to hold or free it.
      </p>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {SWITCHES.map(({ key, label }) => (
          <HoldSwitch
            key={key}
            label={label}
            on={isHeld(key)}
            locked={heldByCase(key)}
            onToggle={() => toggleHold(key)}
            onText="Held"
            offText="Free"
            lockedText="Held by case"
            lockedNote={`This case holds ${label.toLowerCase()} at ${heldAt(key)}. Turn Case off to free it.`}
          />
        ))}
      </div>
      <ModeTabs mode={mode} onChange={setMode} />
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={() => reroll(level)}
          onEnter={setCaseNumber}
          task={forwardTaskLine(level, freeKeys)}
          scenario={forwardCaseStory(caseId)}
          constraint={live.constraint.line}
          rows={[
            {
              label: "Your forward",
              yours: typed && guess.pending ? band.low - 1 : model.forward,
              low: band.low,
              high: band.high,
              format: (v) => num(v),
              yoursLabel: typed && guess.pending ? "—" : undefined,
            },
          ]}
        />
      ) : null}
      <div>
        <ChartDock lit={lit} inside={inside} pulseKey={caseId}>
          <ForwardChart
            band={caseOn ? band : undefined}
            inside={caseOn && inside}
            showYours={!(typed && caseOn && guess.pending)}
          />
          {typed && caseOn && guess.pending ? (
            <>
              <p className="mt-1 text-sm text-muted">Forward — · spot {num(spot, 0)} · submit a guess to see it</p>
              <p className="mt-0.5 text-xs text-muted md:text-sm" data-testid="forward-carry">
                {carryLineGeneral({
                  ratePct: isHeld("rate") ? ratePct : undefined,
                  divPct: isHeld("div") ? divPct : undefined,
                  days: isHeld("days") ? days : undefined,
                })}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">
                Forward {num(model.forward)} · spot {num(spot, 0)} · carry {num(model.forward - spot)}
              </p>
              <p className="mt-0.5 text-xs text-muted md:text-sm" data-testid="forward-carry">
                {carryLine({ spot, ratePct, divPct, days })}
              </p>
            </>
          )}
        </ChartDock>
        {!caseOn ? (
          <PresetSlot caseOn={false}>
            <ForwardPresetRow
              onApply={() => {
                setManual([]);
                guess.reset();
              }}
            />
          </PresetSlot>
        ) : null}
        {typed ? (
          <TypePanel
            fields={typeFields}
            drafts={guess.drafts}
            onDraft={guess.onDraft}
            onSubmit={submitForwardGuess}
            error={guess.error}
            latest={guess.latest}
            history={guess.history}
            band={caseOn ? { text: `Band ${num(band.low)} to ${num(band.high)}` } : undefined}
            steps={typeSteps}
            held={heldForType(
              standardHeld({ spot, ratePct, divPct, days }),
              typeFields.map((f) => f.key),
            )}
          />
        ) : (
        <div>
        <SliderField
          label="Spot"
          definition="spot"
          reason={why("spot")}
          value={spot}
          min={range("spot").min}
          max={range("spot").max}
          step={1}
          display={num(spot, 0)}
          onChange={setSpot}
          disabled={isHeld("spot")}
        />
        <SliderField
          label="Rate (per year)"
          definition="rate"
          reason={why("rate")}
          value={ratePct}
          min={range("rate").min}
          max={range("rate").max}
          step={steps.rate}
          display={pct(ratePct / 100, rateDigits)}
          onChange={setRatePct}
          disabled={isHeld("rate")}
        />
        <SliderField
          label="Dividend yield (per year)"
          definition="div"
          reason={why("div")}
          value={divPct}
          min={range("div").min}
          max={range("div").max}
          step={steps.div}
          display={pct(divPct / 100, rateDigits)}
          onChange={setDivPct}
          disabled={isHeld("div")}
        />
        <SliderField
          label="Days (tenor)"
          definition="days"
          reason={why("days")}
          value={days}
          min={range("days").min}
          max={range("days").max}
          step={steps.days}
          display={`${days}d · ${(days / 365).toFixed(2)} yr`}
          onChange={setDays}
          disabled={isHeld("days")}
        />
        </div>
        )}
        {caseOn ? (
          <PresetSlot caseOn>
            <ForwardPresetRow
              onApply={() => {
                setManual([]);
                guess.reset();
              }}
            />
          </PresetSlot>
        ) : null}
      </div>
      <Guide
        purpose={[
          "This page computes the forward price, F = S·exp((r−q)T). That is the price for delivering the stock at expiry that leaves nobody with a free profit, once you count what the rate earns and what dividends pay out.",
          "It matters because options are priced off the forward, not the spot. The at-the-money strike sits at F, and every other page measures its strikes against it. Here you see what moves F: the rate pushes it up, dividends pull it down, and more days give both more time to work. In a case, spot stays held. A harder level frees more of the other levers: days first, then rate, then dividend.",
        ]}
        steps={[
          "The horizontal axis is days to expiry. The vertical axis is the forward price F, in dollars.",
          "The gold curve is F = S·exp((r−q)T) at every expiry. The dashed line is spot. The gap between the curve and the dashed line is carry.",
          "The vertical gold line is your days. Where it crosses the curve is the forward you are quoting. At zero days the curve starts on spot.",
          "Raise the rate and the curve bends up and away from spot. Raise the dividend yield and it bends down. More days make either bend larger. Raising spot lifts the whole curve in proportion, but the case holds spot.",
          "The shaded strip is the case band. Move days, rate, and dividend until the gold line meets the curve inside the strip.",
        ]}
        terms={[
          {
            term: "Forward",
            def: "F = S·exp((r−q)T). Where the at-the-money strike lives. Not the spot.",
          },
          { term: "Spot (S)", def: "The price of the stock right now." },
          {
            term: "Tenor",
            def: "Only a length of time: how long until expiry. A 3-month tenor ends in 3 months (T = 0.25 yr). It says nothing about how much return anyone wants. Here it is the Days lever, and T is days ÷ 365. Worked example: rate 4% a year, no dividend, 3-month tenor. Carry ≈ 4%/yr × 0.25 yr = 1%, so a $100 stock has a forward of about $101 (exactly 100 × e^0.01 = $101.01).",
          },
          {
            term: "Rate (r) and dividend yield (q)",
            def: "Both are per year. r is the yearly interest rate on cash. q is the yearly dividend paid out, as a percent of the stock price. Over a tenor shorter than a year you get only that slice: 4% a year for half a year is about 2%.",
          },
          {
            term: "Carry",
            def: "What it costs or earns to hold the stock until expiry: the rate you give up minus the dividends you collect. Carry ≈ (r − q) × T, a yearly rate times the tenor in years. It is the gap between F and spot. The app compounds continuously, F = S·e^((r−q)T), so the simple product is “about” and the exact forward is shown next to it.",
          },
          {
            term: "Strike (K)",
            def: "The fixed price written into an option contract. Later pages price options at strikes measured against F.",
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
          { term: "Case", def: "A numbered target. The same number is always the same target." },
          {
            term: "Band",
            def: "Close enough. Land in it and the gold word shows under your number. Step back out and the word goes away.",
          },
          {
            term: "Hard levels",
            def: `Levels 4 and 5 draw rare but plausible setups: about 2 standard deviations from normal at level 4, 3 at level 5. Normal here is a rate of ${NORMAL.rate.mean}% give or take ${NORMAL.rate.sd} points, a dividend yield of ${NORMAL.div.mean}% give or take ${NORMAL.div.sd} points. Think of a very high or very low rate, or a big dividend.`,
          },
        ]}
        equations={PAGE_EQUATIONS.forward}
      />
    </PageShell>
  );
}
