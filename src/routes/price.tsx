import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  ChartDock,
  CaseSwitch,
  Guide,
  HoldSwitch,
  PageShell,
  PriceChart,
  PricePresetRow,
  SliderField,
  num,
  pct,
  useDeskModel,
} from "@/components/desk-ui";
import { jumpToSection } from "@/lib/help-jump";
import { ModeTabs, TypePanel, parseTypedNumber } from "@/components/type-panel";
import { forwardPrice, quoteAt } from "@/lib/black76";
import { useTypeMode, useTypedGuess } from "@/lib/use-type-mode";
import { missToBand, typeOutputMessage } from "@/lib/type-mode";
import { priceTypeSteps } from "@/lib/page-type-steps";
import { priceCase, priceLevel, type PriceLevel } from "@/lib/cases";
import { priceStart } from "@/lib/case-starts";
import { leverWhy, rangeWhy, taleText, type Tale } from "@/lib/price-stories";
import { NORMAL, PROBE_TRAVEL, priceRange } from "@/lib/case-ranges";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { priceCaseScenario } from "@/lib/price-case-scenarios";
import { BLACK76_DEF_ID, BLACK76_TERM, ProbeDeeperLink } from "@/components/deeper-notes";
import { useDeskStore } from "@/lib/desk-store";
import { useCaseUrl } from "@/lib/use-case-url";

export const Route = createFileRoute("/price")({ component: PricePage });

const LEVELS: { id: PriceLevel; band: string }[] = [
  { id: 1, band: "10k" },
  { id: 2, band: "20k" },
  { id: 3, band: "30k" },
  { id: 4, band: "40k" },
  { id: 5, band: "50k" },
];

const TASK: Record<PriceLevel, string> = {
  1: "Only ATM vol moves. The other switches are held.",
  2: "Spot is free. Days, rate, and dividend stay held.",
  3: "Spot and days are free. Rate and dividend stay held.",
  4: "Dividend stays held. The other levers move. A rare but plausible setup: rate and vol sit about 2 standard deviations from normal.",
  5: "No switch is held. All five levers move, each inside its level-5 range, because the book still has to be one a manager would look at. A rarer but plausible setup: rate, dividend, and vol sit about 3 standard deviations from normal.",
};

type HoldKey = "spot" | "days" | "rate" | "div";

const LEVEL_HOLDS: Record<PriceLevel, HoldKey[]> = {
  1: ["spot", "days", "rate", "div"],
  2: ["days", "rate", "div"],
  3: ["rate", "div"],
  4: ["div"],
  5: [],
};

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
  const probePct = useDeskStore((s) => s.probePct);
  const setProbePct = useDeskStore((s) => s.setProbePct);
  const applyPriceLevers = useDeskStore((s) => s.applyPriceLevers);
  const { mode, setMode, typed } = useTypeMode();
  const guess = useTypedGuess();
  const caseId = useDeskStore((s) => s.priceCase);
  const rerollPrice = useDeskStore((s) => s.rerollPrice);
  const setCaseNumber = useDeskStore((s) => s.setPriceCase);
  const band = priceCase(caseId);
  const quizLevel = priceLevel(caseId);
  const caseOn = useDeskStore((s) => s.caseOn.price);
  const setCaseOnFor = useDeskStore((s) => s.setCaseOn);
  const setCaseOn = (on: boolean) => setCaseOnFor("price", on);
  const [tale, setTale] = useState<Tale>("mill");
  const [fullTale, setFullTale] = useState(false);
  const [freeLevel, setFreeLevel] = useState<PriceLevel>(quizLevel);
  const [holds, setHolds] = useState<HoldKey[]>(LEVEL_HOLDS[quizLevel]);
  const level = caseOn ? quizLevel : freeLevel;
  const levelHolds = LEVEL_HOLDS[level];
  const held = {
    spot: holds.includes("spot"),
    days: holds.includes("days"),
    rate: holds.includes("rate"),
    div: holds.includes("div"),
  };

  // Case on: a free lever travels only the range priceCase samples. Case off: open travel, no snapping.
  const heldByCase = (key: HoldKey) => caseOn && levelHolds.includes(key);
  const travel = {
    spot: priceRange(level, "spot", caseOn),
    vol: priceRange(level, "vol", caseOn),
    days: priceRange(level, "days", caseOn),
    rate: priceRange(level, "rate", caseOn),
    div: priceRange(level, "div", caseOn),
  };
  // Held levers keep open travel on screen and are pinned to the case constant below.
  const openOr = (lever: "spot" | "vol" | "days" | "rate" | "div", key?: HoldKey) =>
    key && heldByCase(key) ? priceRange(level, lever, false) : travel[lever];
  const spotRange = openOr("spot", "spot");
  const daysRange = openOr("days", "days");
  const rateRange = openOr("rate", "rate");
  const divRange = openOr("div", "div");
  const volRange = travel.vol;
  // The refusal sentence shows only while the case clips that lever. Held levers keep their held reason.
  const freeReason = (lever: "spot" | "vol" | "days" | "rate" | "div", key?: HoldKey) =>
    caseOn && !(key && heldByCase(key)) ? rangeWhy(tale, level, lever) : undefined;
  useCaseClamp(caseOn, [
    { value: spot, range: spotRange, set: setSpot },
    { value: atmPct, range: volRange, set: setAtmPct },
    { value: days, range: daysRange, set: setDays },
    { value: ratePct, range: rateRange, set: setRatePct },
    { value: divPct, range: divRange, set: setDivPct },
  ]);

  useEffect(() => {
    if (!caseOn) {
      setHolds([]);
      return;
    }
    setHolds(LEVEL_HOLDS[quizLevel]);
    applyPriceLevers(priceStart(caseId));
  }, [caseOn, caseId, quizLevel, applyPriceLevers]);

  useCaseUrl(caseId, setCaseNumber, caseOn);
  useEffect(() => {
    guess.reset();
  }, [caseOn, caseId, guess.reset]);

  function pickLevel(id: PriceLevel) {
    if (!caseOn) {
      setFreeLevel(id);
      setHolds(LEVEL_HOLDS[id]);
      return;
    }
    rerollPrice(id);
  }

  function toggleCase() {
    if (caseOn) setFreeLevel(quizLevel);
    setCaseOn(!caseOn);
  }

  function toggleHold(key: HoldKey) {
    if (caseOn && levelHolds.includes(key)) return;
    setHolds((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  const typeFields = [
    !held.spot ? { key: "spot", label: "Spot", min: spotRange.min, max: spotRange.max } : null,
    { key: "vol", label: "ATM vol %", min: volRange.min, max: volRange.max, suffix: "%" },
    !held.days
      ? { key: "days", label: "Days", min: daysRange.min, max: daysRange.max, suffix: "d" }
      : null,
    !held.rate
      ? { key: "rate", label: "Rate %", min: rateRange.min, max: rateRange.max, suffix: "%" }
      : null,
    !held.div
      ? { key: "div", label: "Dividend yield %", min: divRange.min, max: divRange.max, suffix: "%" }
      : null,
  ].filter((field): field is NonNullable<typeof field> => Boolean(field));

  function submitPriceGuess() {
    const next = { spot, ratePct, divPct, days, atmPct };
    for (const field of typeFields) {
      const parsed = parseTypedNumber(guess.drafts[field.key] ?? "", field.min, field.max);
      if (typeof parsed === "string") {
        guess.setError(parsed);
        return;
      }
      if (field.key === "vol") next.atmPct = parsed;
      else if (field.key === "rate") next.ratePct = parsed;
      else if (field.key === "div") next.divPct = parsed;
      else if (field.key === "spot") next.spot = parsed;
      else if (field.key === "days") next.days = parsed;
    }
    applyPriceLevers(next);
    const time = next.days / 365;
    const rate = next.ratePct / 100;
    const dividend = next.divPct / 100;
    const forward = forwardPrice(next.spot, rate, dividend, time);
    const call = quoteAt(forward, forward, time, rate, dividend, next.atmPct / 100).call;
    if (!caseOn) {
      guess.push({ message: `Model call ${num(call)}.`, summary: `C ${num(call)}`, inside: false });
      return;
    }
    const { miss, inside } = missToBand(call, band.low, band.high);
    guess.push({
      message: typeOutputMessage(
        miss,
        inside,
        { level, caseOn },
        { unit: "dollars", digits: 2, aLot: 1, aBit: 0.25 },
      ),
      summary: `C ${num(call)}`,
      inside,
    });
  }

  const priceSteps = priceTypeSteps({
    spot,
    days: held.days ? days : undefined,
    ratePct: held.rate ? ratePct : undefined,
    divPct: held.div ? divPct : undefined,
    free: typeFields.map((field) => field.label),
  });

  return (
    <PageShell
      kicker="What the option costs"
      title="Price"
      formula="C = e^(−rT) [F N(d1) − K N(d2)]"
    >
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={toggleCase} />
      </div>
      <div className="mb-3 grid grid-cols-5 gap-1">
        {LEVELS.map((item) => {
          const active = item.id === level;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => pickLevel(item.id)}
              className={
                "min-h-11 rounded-full border text-sm " +
                (active ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
              }
            >
              {item.band}
            </button>
          );
        })}
      </div>
      <ModeTabs mode={mode} onChange={setMode} />
      <p className="mb-2 text-sm text-muted">
        Held levers stay where they are while you move the others. Tap one to hold or free it.
      </p>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <HoldSwitch
          label="Spot"
          on={held.spot}
          locked={caseOn && levelHolds.includes("spot")}
          onToggle={() => toggleHold("spot")}
          onText="Held"
          offText="Free"
          lockedText="Held by case"
          lockedNote="This case holds spot at its value. Turn Case off to free it."
        />
        <HoldSwitch
          label="Days"
          on={held.days}
          locked={caseOn && levelHolds.includes("days")}
          onToggle={() => toggleHold("days")}
          onText="Held"
          offText="Free"
          lockedText="Held by case"
          lockedNote="This case holds days at its value. Turn Case off to free it."
        />
        <HoldSwitch
          label="Rate"
          on={held.rate}
          locked={caseOn && levelHolds.includes("rate")}
          onToggle={() => toggleHold("rate")}
          onText="Held"
          offText="Free"
          lockedText="Held by case"
          lockedNote="This case holds rate at its value. Turn Case off to free it."
        />
        <HoldSwitch
          label="Div"
          on={held.div}
          locked={caseOn && levelHolds.includes("div")}
          onToggle={() => toggleHold("div")}
          onText="Held"
          offText="Free"
          lockedText="Held by case"
          lockedNote="This case holds div at its value. Turn Case off to free it."
        />
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <Choice on={tale === "mill"} onClick={() => setTale("mill")} label="Feed mill" />
        <Choice on={tale === "stock"} onClick={() => setTale("stock")} label="Stock" />
        <Choice on={!fullTale} onClick={() => setFullTale(false)} label="Short" />
        <Choice on={fullTale} onClick={() => setFullTale(true)} label="Full" />
      </div>
      <TaleBlock
        text={taleText(
          tale,
          fullTale,
          caseOn ? { low: num(band.low), high: num(band.high) } : null,
        )}
      />
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={() => rerollPrice(level)}
          onEnter={setCaseNumber}
          task={TASK[level]}
          scenario={priceCaseScenario(caseId)}
          rows={[
            {
              label: "ATM call",
              yours: typed && guess.pending ? band.low - 1 : model.atmCall,
              low: band.low,
              high: band.high,
              format: (value) => num(value),
              yoursLabel: typed && guess.pending ? "—" : undefined,
            },
          ]}
        />
      ) : null}
      <div>
        <ChartDock>
          <PriceChart />
          <p className="mt-1 text-sm text-muted">
            Forward {num(model.forward)} · K {num(model.probeStrike)} ({probePct.toFixed(0)}% of F)
            · call {num(model.probe.call, 2)} · put {num(model.probe.put, 2)}
          </p>
          <p
            className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted"
            data-testid="price-black76-row"
          >
            <span>Priced with</span>
            <a
              href={"#" + BLACK76_DEF_ID}
              data-testid="price-black76-link"
              className="inline-flex min-h-11 items-center text-brass underline decoration-brass/40 underline-offset-2"
              onClick={(event) => {
                event.preventDefault();
                jumpToSection(BLACK76_DEF_ID);
              }}
            >
              Black-76
            </a>
            <span aria-hidden="true">·</span>
            <span className="inline-flex min-h-11 items-center">
              <ProbeDeeperLink inline />
            </span>
          </p>
        </ChartDock>
        <PricePresetRow onApply={() => guess.reset()} />
        {typed ? (
          <TypePanel
            fields={typeFields}
            drafts={guess.drafts}
            onDraft={guess.onDraft}
            onSubmit={submitPriceGuess}
            error={guess.error}
            latest={guess.latest}
            history={guess.history}
            band={caseOn ? { text: `Band ${num(band.low)} to ${num(band.high)}` } : undefined}
            steps={priceSteps}
          />
        ) : (
          <div className="mt-2">
            <SliderField
              label="Strike, percent of forward"
              definition="strike"
              hint="The gold line on the chart. This is a readout strike, not a case lever."
              value={probePct}
              min={PROBE_TRAVEL.strike.open.min}
              max={PROBE_TRAVEL.strike.open.max}
              step={1}
              display={`${probePct.toFixed(0)}% F`}
              onChange={setProbePct}
            />
            <SliderField
              label="Spot"
              definition="spot"
              reason={freeReason("spot", "spot")}
              hint={leverWhy(tale, "spot", num(spot, 0), held.spot, heldByCase("spot"))}
              value={spot}
              min={spotRange.min}
              max={spotRange.max}
              step={1}
              display={num(spot, 0)}
              onChange={setSpot}
              disabled={held.spot}
            />
            <SliderField
              label="ATM vol"
              definition="vol"
              reason={freeReason("vol")}
              hint={leverWhy(tale, "vol", pct(atmPct / 100), false, false)}
              value={atmPct}
              min={volRange.min}
              max={volRange.max}
              step={0.5}
              display={pct(atmPct / 100)}
              onChange={setAtmPct}
            />
            <SliderField
              label="Days"
              definition="days"
              reason={freeReason("days", "days")}
              hint={leverWhy(tale, "days", `${days} days`, held.days, heldByCase("days"))}
              value={days}
              min={daysRange.min}
              max={daysRange.max}
              step={1}
              display={`${days}d`}
              onChange={setDays}
              disabled={held.days}
            />
            <SliderField
              label="Rate"
              definition="rate"
              reason={freeReason("rate", "rate")}
              hint={leverWhy(tale, "rate", pct(ratePct / 100), held.rate, heldByCase("rate"))}
              value={ratePct}
              min={rateRange.min}
              max={rateRange.max}
              step={0.1}
              display={pct(ratePct / 100)}
              onChange={setRatePct}
              disabled={held.rate}
            />
            <SliderField
              label="Dividend yield"
              definition="div"
              reason={freeReason("div", "div")}
              hint={leverWhy(tale, "div", pct(divPct / 100), held.div, heldByCase("div"))}
              value={divPct}
              min={divRange.min}
              max={divRange.max}
              step={0.1}
              display={pct(divPct / 100)}
              onChange={setDivPct}
              disabled={held.div}
            />
          </div>
        )}
      </div>
      <Guide
        purpose={[
          "This page computes the fee for a call and a put at every strike, using Black-76. The inputs are the forward, the time left, the discount, and one volatility for each strike. The case asks you to find the inputs that give a fee a manager would accept.",
          "It matters because the fee is the quote: five inputs turn into one dollar number, and moving one lever at a time shows which ones the fee actually leans on. The strike is redrawn at the forward, so dragging spot prices a new at-the-money option on a more or less expensive stock. It does not show an old option sliding into the money. On an at-the-money call the rate lifts the forward and the discount pulls the fee back by the same amount, so those two cancel.",
        ]}
        steps={[
          "The horizontal axis is the strike, in dollars. The vertical axis is the option price, in dollars. The gold curve is the call. The light curve is the put.",
          "The call falls as the strike rises. The put rises. They cross near the forward.",
          "Raise ATM vol and both curves lift. Vol prices uncertainty, not a direction. Raise days and both curves lift too, because more time means more room for a large move.",
          "Raise spot and the picture slides right, because the forward moved with the spot. Raise the rate and it slides right too, but the at-the-money fee barely changes, because the discount pulls it back. Raise the dividend yield and it slides left and the at-the-money fee falls.",
          "The vertical gold line is the strike being read. The prices under the chart are that strike.",
        ]}
        terms={[
          {
            term: "Forward",
            def: "F = S·exp((r−q)T). The no-arbitrage price at expiry after rates and dividends.",
          },
          {
            ...BLACK76_TERM,
            after: (
              <>
                {" "}
                <ProbeDeeperLink inline />
              </>
            ),
          },
          { term: "Call", def: "The right to buy at K. Worth more when K is below the forward." },
          { term: "Put", def: "The right to sell at K. Worth more when K is above the forward." },
          {
            term: "Hard levels",
            def: `Levels 4 and 5 draw rare but plausible setups: about 2 standard deviations from normal at level 4, 3 at level 5. Normal here is a rate of ${NORMAL.rate.mean}% give or take ${NORMAL.rate.sd} points, a dividend yield of ${NORMAL.div.mean}% give or take ${NORMAL.div.sd} points, and an ATM vol of ${NORMAL.vol.mean}% give or take ${NORMAL.vol.sd} points. Think a vol spike, a very high or very low rate, or a big dividend.`,
          },
        ]}
        afterDefinitions={<ProbeDeeperLink />}
        equations={PAGE_EQUATIONS.price}
      />
    </PageShell>
  );
}

function Choice({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "min-h-11 rounded-full border text-sm " +
        (on ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
      }
    >
      {label}
    </button>
  );
}

function TaleBlock({ text }: { text: string }) {
  return (
    <div className="mb-4">
      <p className="text-xs tracking-[0.16em] text-brass uppercase">Synthesized</p>
      {text.split("\n\n").map((paragraph) => (
        <p key={paragraph.slice(0, 48)} className="mt-3 text-sm text-fg">
          {paragraph}
        </p>
      ))}
    </div>
  );
}
