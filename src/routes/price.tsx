import { useEffect, useMemo, useState } from "react";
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
  PresetSlot,
  SliderField,
  num,
  pct,
  useDeskModel,
} from "@/components/desk-ui";
import { jumpToSection } from "@/lib/help-jump";
import { ModeTabs, TypePanel, parseTypedNumber } from "@/components/type-panel";
import { heldForType, standardHeld } from "@/lib/type-held";
import { forwardPrice, quoteAt } from "@/lib/black76";
import { useTypeMode, useTypedGuess } from "@/lib/use-type-mode";
import { missToBand, typeOutputMessage } from "@/lib/type-mode";
import { priceTypeSteps } from "@/lib/page-type-steps";
import { priceLevel, type PriceLevel } from "@/lib/cases";
import { priceLiveCase, priceLiveStart, priceLiveValue } from "@/lib/case-live";
import { leverWhy, rangeWhy, taleText, type Tale } from "@/lib/price-stories";
import { NORMAL, GREEKS_TRAVEL, priceRange } from "@/lib/case-ranges";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { PAGE_EQUATIONS } from "@/lib/equations";
import {
  TALE_CHOICES,
  BREAKEVEN_LINE,
  FEE_DEFINITION,
  practiceNouns,
  priceCaseText,
  priceTaskLine,
  shortNoun,
  taleChoiceLabel,
  type TaleChoice,
} from "@/lib/price-story-view";
import { PRICE_PRESETS } from "@/lib/price-presets";
import { presetNouns } from "@/lib/scenario-nouns";
import { typeChartLit } from "@/lib/chart-lit";
import {
  MAX_PRICE_GHOSTS,
  formatGhostLabel,
  pinPriceCurve,
  type PriceCurveParams,
  type PriceGhost,
} from "@/lib/price-compare";
import {
  DEEP_MONEYNESS_ONE_LINER,
  INTRINSIC_DEF_ID,
  INTRINSIC_ONE_LINER,
  LOG_MONEYNESS_DEF_ID,
  LOG_MONEYNESS_ONE_LINER,
  MONEYNESS_DEF_ID,
  MONEYNESS_PARAGRAPHS,
  MONEYNESS_TITLE,
  PARITY_DEF_ID,
  PARITY_EXAMPLE_GAP,
  PARITY_ONE_LINER,
  moneynessCaption,
} from "@/lib/moneyness";
import { PriceMoneynessLink } from "@/components/moneyness-link";
import { StrategiesLink } from "@/components/strategies-link";
import { STRATEGY_SECTIONS } from "@/lib/strategies";
import { BLACK76_DEF_ID, BLACK76_TERM, GreeksDeeperLink } from "@/components/deeper-notes";
import { useDeskStore } from "@/lib/desk-store";
import { useCaseUrl } from "@/lib/use-case-url";
import { priceHardAdapter } from "@/lib/hard-mode/price-adapter";
import { useHardMode } from "@/lib/hard-mode/use-hard-mode";
import {
  HardExplainer,
  HardModeToggle,
  HardPanel,
  HardStatusLine,
} from "@/components/hard-mode-panel";

export const Route = createFileRoute("/price")({ component: PricePage });

const LEVELS: { id: PriceLevel; band: string }[] = [
  { id: 1, band: "10k" },
  { id: 2, band: "20k" },
  { id: 3, band: "30k" },
  { id: 4, band: "40k" },
  { id: 5, band: "50k" },
];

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
  const slope = useDeskStore((s) => s.slope);
  const convexity = useDeskStore((s) => s.convexity);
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
  const live = priceLiveCase(caseId);
  const band = live;
  const quizLevel = priceLevel(caseId);
  const caseOn = useDeskStore((s) => s.caseOn.price);
  const setCaseOnFor = useDeskStore((s) => s.setCaseOn);
  const setCaseOn = (on: boolean) => setCaseOnFor("price", on);
  // Story choice: "random" lets the case pick. Text only; numbers and solvability never change.
  const [taleChoice, setTaleChoice] = useState<TaleChoice>("random");
  const caseText = priceCaseText(caseId, taleChoice);
  const tale: Tale = caseOn ? caseText.tale : taleChoice === "random" ? "stock" : taleChoice;
  const [fullTale, setFullTale] = useState(false);
  const [freeLevel, setFreeLevel] = useState<PriceLevel>(quizLevel);
  const [holds, setHolds] = useState<HoldKey[]>(LEVEL_HOLDS[quizLevel]);
  const level = caseOn ? quizLevel : freeLevel;
  const extraHolds = caseOn ? live.extraHoldKeys : [];
  const levelHolds = LEVEL_HOLDS[level];
  const volHeld = extraHolds.includes("vol");
  const strikeHeld = extraHolds.includes("strike");
  const held = {
    spot: holds.includes("spot") || extraHolds.includes("spot"),
    days: holds.includes("days") || extraHolds.includes("days"),
    rate: holds.includes("rate") || extraHolds.includes("rate"),
    div: holds.includes("div") || extraHolds.includes("div"),
  };

  // Case on: a free lever travels only the range priceCase samples. Case off: open travel, no snapping.
  const heldByCase = (key: HoldKey) =>
    caseOn && (levelHolds.includes(key) || extraHolds.includes(key));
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
    const extra = live.extraHoldKeys.filter(
      (k): k is HoldKey => k === "spot" || k === "days" || k === "rate" || k === "div",
    );
    setHolds([...new Set([...LEVEL_HOLDS[quizLevel], ...extra])]);
    applyPriceLevers(priceLiveStart(caseId));
    setProbePct(live.pinStrikePct);
  }, [caseOn, caseId, quizLevel, applyPriceLevers, setProbePct]);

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
    if (caseOn && (levelHolds.includes(key) || extraHolds.includes(key))) return;
    setHolds((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  const activePreset = !caseOn
    ? PRICE_PRESETS.find(
        (preset) =>
          Math.abs(spot - preset.spot) < 1e-9 &&
          Math.abs(ratePct - preset.ratePct) < 1e-9 &&
          Math.abs(divPct - preset.divPct) < 1e-9 &&
          Math.abs(days - preset.days) < 1e-9 &&
          Math.abs(atmPct - preset.atmPct) < 1e-9 &&
          Math.abs(probePct - preset.probePct) < 1e-9,
      )
    : undefined;
  const nouns = caseOn
    ? caseText.nouns
    : taleChoice === "random"
      ? presetNouns(activePreset?.id)
      : practiceNouns(taleChoice);

  const typeFields = [
    !held.spot
      ? { key: "spot", label: nouns.labels.spot, min: spotRange.min, max: spotRange.max }
      : null,
    !volHeld
      ? { key: "vol", label: nouns.labels.vol, min: volRange.min, max: volRange.max, suffix: "%" }
      : null,
    !held.days
      ? {
          key: "days",
          label: nouns.labels.days,
          min: daysRange.min,
          max: daysRange.max,
          suffix: "d",
        }
      : null,
    !held.rate
      ? {
          key: "rate",
          label: nouns.labels.rate,
          min: rateRange.min,
          max: rateRange.max,
          suffix: "%",
        }
      : null,
    !held.div
      ? { key: "div", label: nouns.labels.div, min: divRange.min, max: divRange.max, suffix: "%" }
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
    const value = priceLiveValue(
      next,
      caseOn ? live.pinStrikePct : 100,
      caseOn ? live.targetKind : "call",
    );
    const tag =
      !caseOn || live.targetKind === "call" ? "C" : live.targetKind === "put" ? "P" : "BE";
    if (!caseOn) {
      guess.push({
        message: `Model call ${num(value)}.`,
        summary: `C ${num(value)}`,
        inside: false,
      });
      return;
    }
    const { miss, inside } = missToBand(value, band.low, band.high);
    guess.push({
      message: typeOutputMessage(
        miss,
        inside,
        { level, caseOn },
        { unit: "dollars", digits: 2, aLot: 1, aBit: 0.25 },
      ),
      summary: `${tag} ${num(value)}`,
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

  const [ghosts, setGhosts] = useState<PriceGhost[]>([]);
  const [pinSeq, setPinSeq] = useState(1);
  useEffect(() => {
    if (caseOn) setGhosts([]);
  }, [caseOn]);
  const liveParams: PriceCurveParams = useMemo(
    () => ({ spot, days, ratePct, divPct, atmPct, slope, convexity }),
    [spot, days, ratePct, divPct, atmPct, slope, convexity],
  );
  const labeledGhosts = ghosts.map((ghost) => ({
    ...ghost,
    label: formatGhostLabel(ghost.params, liveParams),
  }));
  const pinFull = ghosts.length >= MAX_PRICE_GHOSTS;
  function pinCurve() {
    if (caseOn) return;
    setGhosts((current) => pinPriceCurve(current, liveParams, pinSeq));
    setPinSeq((n) => n + 1);
  }

  const putFocus =
    (caseOn && live.targetKind === "put") ||
    (!caseOn && (activePreset?.id === "deep-itm-put" || activePreset?.id === "close-otm-put"));
  const yours =
    typed && guess.pending
      ? band.low - 1
      : priceLiveValue(
          { spot, ratePct, divPct, days, atmPct },
          caseOn ? live.pinStrikePct : probePct,
          caseOn ? live.targetKind : "call",
        );
  const inside = caseOn && yours >= band.low && yours <= band.high;
  const lit = typeChartLit({
    caseOn,
    typed,
    hasGuess: !guess.pending,
    dirty: guess.dirty,
    inside,
  });
  // Hard mode (template in src/lib/hard-mode, AGENTS.md “Hard mode template”): L4/L5 with a case on.
  const hardAvailable = caseOn && level >= 4;
  const [hardOn, setHardOn] = useState(false);
  const hardLabels = useMemo(
    () => Object.fromEntries(Object.entries(nouns.labels).map(([k, v]) => [k, shortNoun(v)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [caseId, taleChoice, caseOn],
  );
  const hardAdapter = useMemo(
    () => (hardAvailable && hardOn ? priceHardAdapter(caseId, hardLabels) : null),
    [hardAvailable, hardOn, caseId, hardLabels],
  );
  const hard = useHardMode({
    adapter: hardAdapter,
    enabled: hardAvailable && hardOn,
    paused: typed,
    values: { spot, vol: atmPct, days, rate: ratePct, div: divPct },
    apply: (s) => {
      const keys = Object.keys(s);
      if (keys.length === 1 && keys[0] === "days") return setDays(s.days!);
      applyPriceLevers({
        spot: s.spot ?? spot,
        atmPct: s.vol ?? atmPct,
        days: s.days ?? days,
        ratePct: s.rate ?? ratePct,
        divPct: s.div ?? divPct,
      });
    },
  });
  const hardActive = hardAvailable && hardOn && hard.plan != null && !typed;
  const hardLock = (key: string) => hardActive && hard.lockedLever(key);
  const rowLabel =
    live.targetKind === "put"
      ? "Put"
      : live.targetKind === "breakeven"
        ? "Breakeven (K + fee)"
        : "ATM call";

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
      <ModeTabs mode={mode} onChange={setMode} />
      {hardAvailable ? (
        <HardModeToggle on={hardOn} onToggle={() => setHardOn((v) => !v)} typed={typed} />
      ) : null}
      {hardAvailable && hardOn ? (
        <HardExplainer hard={hard} adapter={hardAdapter} />
      ) : null}
      <div className="mb-3" data-testid="price-story">
        <label className="block">
          <span className="mb-1 block text-sm text-muted">
            Story: who would buy this call. It rewrites the case card, lever names and held list;
            the numbers stay the same.
          </span>
          <span className="relative block">
            <select
              data-testid="price-story-select"
              aria-label="Price story"
              value={taleChoice}
              onChange={(event) => setTaleChoice(event.target.value as TaleChoice)}
              className="min-h-11 w-full appearance-none rounded-lg border border-line bg-raised px-3 pr-9 text-sm text-fg [color-scheme:dark]"
            >
              {TALE_CHOICES.map((id) => (
                <option key={id} value={id}>
                  {taleChoiceLabel(id)}
                </option>
              ))}
            </select>
            {/* appearance-none: WebKit on iOS paints its own light menu box otherwise, hiding the label. */}
            <span
              aria-hidden
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
            >
              ▾
            </span>
          </span>
        </label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Choice on={!fullTale} onClick={() => setFullTale(false)} label="Short" />
          <Choice on={fullTale} onClick={() => setFullTale(true)} label="Full" />
        </div>
        <TaleBlock
          text={taleText(
            tale,
            fullTale,
            caseOn ? { low: num(band.low), high: num(band.high) } : null,
            caseOn ? live.input.days : days,
          )}
        />
      </div>
      {caseOn ? (
        <CaseMark
          caseId={caseId}
          onNew={() => rerollPrice(level)}
          onEnter={setCaseNumber}
          task={priceTaskLine(level, nouns, live.extraHoldKeys)}
          scenario={`${FEE_DEFINITION} ${caseText.story}`}
          constraint={
            live.targetKind === "breakeven"
              ? `${caseText.constraintLine} ${BREAKEVEN_LINE}`
              : caseText.constraintLine
          }
          thingsToNote={caseText.note ?? undefined}
          rows={[
            {
              label: rowLabel,
              yours,
              low: band.low,
              high: band.high,
              format: (value) => num(value),
              yoursLabel: typed && guess.pending ? "—" : undefined,
            },
          ]}
        />
      ) : null}
      <div>
        <ChartDock lit={lit} inside={inside} pulseKey={caseId}>
          <PriceChart putFocus={putFocus} ghosts={caseOn ? [] : labeledGhosts} compact />
          <p className="mt-0.5 text-xs text-muted md:text-sm" data-testid="price-readout">
            Forward {num(model.forward)} · K {num(model.probeStrike)} ({probePct.toFixed(0)}% of F)
            · call {num(model.probe.call, 2)} · put {num(model.probe.put, 2)}
          </p>
          {hardActive ? <HardStatusLine hard={hard} adapter={hardAdapter} /> : null}
        </ChartDock>
        {hardActive ? <HardPanel hard={hard} adapter={hardAdapter} /> : null}
        <p className="mt-1 text-xs text-muted md:text-sm">
          Gold curve is the call · White curve is the put.{" "}
          {moneynessCaption(model.probeStrike, model.forward)} <PriceMoneynessLink local />
        </p>
        <p
          className="flex flex-wrap items-center gap-x-2 text-xs text-muted md:text-sm"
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
            <GreeksDeeperLink inline />
          </span>
        </p>
        <div className="mt-2" data-testid="price-compare">
          <div className="flex gap-2">
            <button
              type="button"
              data-testid="price-compare-pin"
              disabled={caseOn || pinFull}
              onClick={pinCurve}
              className="min-h-11 flex-1 rounded-full border border-line bg-raised px-3 text-sm text-fg disabled:opacity-50"
            >
              Pin curve
            </button>
            <button
              type="button"
              data-testid="price-compare-clear"
              disabled={caseOn || ghosts.length === 0}
              onClick={() => setGhosts([])}
              className="min-h-11 flex-1 rounded-full border border-line bg-raised px-3 text-sm text-fg disabled:opacity-50"
            >
              Clear
            </button>
          </div>
          <p className="mt-1 text-xs text-muted md:text-sm">
            {caseOn
              ? "Compare is for free practice, so it stays off while a case is on and cannot show the target."
              : "Pin, then change time or rate to see how they relate."}
          </p>
          {!caseOn && labeledGhosts.length ? (
            <p className="mt-1 flex flex-wrap gap-1" data-testid="price-compare-chips">
              {labeledGhosts.map((ghost) => (
                <span
                  key={ghost.id}
                  className="rounded-full border border-line px-2 py-0.5 text-xs text-muted"
                >
                  {ghost.label}
                </span>
              ))}
            </p>
          ) : null}
        </div>
        {!caseOn ? (
          <PresetSlot caseOn={false}>
            <PricePresetRow onApply={() => guess.reset()} />
          </PresetSlot>
        ) : null}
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
            held={heldForType(
              standardHeld({ spot, ratePct, divPct, days, volPct: atmPct }).map((v) =>
                v.key in nouns.labels
                  ? { ...v, label: shortNoun(nouns.labels[v.key as keyof typeof nouns.labels]) }
                  : v,
              ),
              typeFields.map((f) => f.key),
            )}
          />
        ) : (
          <div className="mt-2">
            <SliderField
              label={nouns.labels.strike}
              definition="strike"
              definitionTerm={nouns.terms.strike?.term}
              definitionText={nouns.terms.strike?.definition}
              hint="The vertical line on the chart (gold for a call focus, white for a put focus). This is a readout strike, not a case lever."
              value={probePct}
              min={GREEKS_TRAVEL.strike.open.min}
              max={GREEKS_TRAVEL.strike.open.max}
              step={1}
              display={`${probePct.toFixed(0)}% F`}
              onChange={setProbePct}
              disabled={strikeHeld}
            />
            <SliderField
              label={nouns.labels.spot}
              definition="spot"
              definitionTerm={nouns.terms.spot?.term}
              definitionText={nouns.terms.spot?.definition}
              reason={freeReason("spot", "spot")}
              hint={leverWhy(tale, "spot", num(spot, 0), held.spot, heldByCase("spot"))}
              value={spot}
              min={spotRange.min}
              max={spotRange.max}
              step={1}
              display={num(spot, 0)}
              onChange={setSpot}
              disabled={held.spot || hardLock("spot")}
            />
            <SliderField
              label={nouns.labels.vol}
              definition="vol"
              definitionTerm={nouns.terms.vol?.term}
              definitionText={nouns.terms.vol?.definition}
              reason={freeReason("vol")}
              hint={leverWhy(tale, "vol", pct(atmPct / 100), false, false)}
              value={atmPct}
              min={volRange.min}
              max={volRange.max}
              step={0.5}
              display={pct(atmPct / 100)}
              onChange={setAtmPct}
              disabled={volHeld || hardLock("vol")}
            />
            <SliderField
              label={nouns.labels.days}
              definition="days"
              definitionTerm={nouns.terms.days?.term}
              definitionText={nouns.terms.days?.definition}
              reason={freeReason("days", "days")}
              hint={leverWhy(tale, "days", `${days} days`, held.days, heldByCase("days"))}
              value={days}
              min={daysRange.min}
              max={daysRange.max}
              step={1}
              display={`${days}d`}
              onChange={setDays}
              disabled={held.days || hardLock("days")}
            />
            <SliderField
              label={nouns.labels.rate}
              definition="rate"
              definitionTerm={nouns.terms.rate?.term}
              definitionText={nouns.terms.rate?.definition}
              reason={freeReason("rate", "rate")}
              hint={leverWhy(tale, "rate", pct(ratePct / 100), held.rate, heldByCase("rate"))}
              value={ratePct}
              min={rateRange.min}
              max={rateRange.max}
              step={0.1}
              display={pct(ratePct / 100)}
              onChange={setRatePct}
              disabled={held.rate || hardLock("rate")}
            />
            <SliderField
              label={nouns.labels.div}
              definition="div"
              definitionTerm={nouns.terms.div?.term}
              definitionText={nouns.terms.div?.definition}
              reason={freeReason("div", "div")}
              hint={leverWhy(tale, "div", pct(divPct / 100), held.div, heldByCase("div"))}
              value={divPct}
              min={divRange.min}
              max={divRange.max}
              step={0.1}
              display={pct(divPct / 100)}
              onChange={setDivPct}
              disabled={held.div || hardLock("div")}
            />
          </div>
        )}
        {caseOn ? (
          <PresetSlot caseOn>
            <PricePresetRow onApply={() => guess.reset()} />
          </PresetSlot>
        ) : null}
      </div>
      <Guide
        purpose={[
          "This page computes the fee for a call and a put at every strike, using Black-76. The inputs are the forward, the time left, the discount, and one volatility for each strike. The case asks you to find the inputs that give a fee a manager would accept.",
          "It matters because the fee is the quote: five inputs turn into one dollar number, and moving one lever at a time shows which ones the fee actually leans on. The strike is redrawn at the forward, so dragging spot prices a new at-the-money option on a more or less expensive stock. It does not show an old option sliding into the money. On an at-the-money call the rate lifts the forward and the discount pulls the fee back by the same amount, so those two cancel.",
        ]}
        steps={[
          "The horizontal axis is the strike, in dollars. The vertical axis is the option price, in dollars. The gold curve is the call. The white curve is the put.",
          "The call falls as the strike rises. The put rises. They cross near the forward.",
          "Raise ATM vol and both curves lift. Vol prices uncertainty, not a direction. Raise days and both curves lift too, because more time means more room for a large move.",
          "Raise spot and the picture slides right, because the forward moved with the spot. Raise the rate and it slides right too, but the at-the-money fee barely changes, because the discount pulls it back. Raise the dividend yield and it slides left and the at-the-money fee falls.",
          "The vertical line is the strike being read (gold for a call focus, white for a put focus). The prices under the chart are that strike.",
          "In free practice, Pin curve keeps the current gold and white curves as faded, dashed ghosts (up to three), labeled by what then differs — for example 30d or r=5%. Change time or the rate to see the new curve next to them. Clear removes the ghosts. Compare is off while a case is on, so it cannot give away the target.",
        ]}
        terms={[
          {
            term: "Forward",
            def: "F = S·exp((r−q)T). The no-arbitrage price at expiry after rates and dividends.",
          },
          {
            term: "Vol (σ)",
            def: "Volatility: how much the price is expected to swing in a year, as a percent. More vol makes every option worth more. The ATM vol lever sets it.",
          },
          {
            term: "Tenor (from Forward)",
            def: "Time left until expiry, the Days lever.",
          },
          {
            term: "Fee (premium)",
            def: "What the option buyer pays up front for the right, also called the premium. This page’s Black-76 price is that fee. Breakeven for a call is strike + fee (strike − fee for a put): where the payoff at expiry just covers the fee.",
          },
          {
            term: "Compare (ghost curves)",
            def: "In free practice, Pin curve keeps the current call and put as a faded, dashed ghost (up to three). The label is what still differs from the live levers, for example 30d or r=5%. Compare stays off while a case is on, so it cannot give away the target.",
          },
          {
            ...BLACK76_TERM,
            after: (
              <>
                {" "}
                <GreeksDeeperLink inline />
              </>
            ),
          },
          { term: "Call", def: "The right to buy at K. Worth more when K is below the forward." },
          { term: "Put", def: "The right to sell at K. Worth more when K is above the forward." },
          {
            id: MONEYNESS_DEF_ID,
            term: MONEYNESS_TITLE,
            def: MONEYNESS_PARAGRAPHS.join(" "),
          },
          {
            id: PARITY_DEF_ID,
            term: "Put-call parity",
            def: PARITY_ONE_LINER,
          },
          {
            id: INTRINSIC_DEF_ID,
            term: "Intrinsic and time value",
            def: INTRINSIC_ONE_LINER,
          },
          {
            term: "Deep, near, and far from the money",
            def: DEEP_MONEYNESS_ONE_LINER,
          },
          {
            id: LOG_MONEYNESS_DEF_ID,
            term: "Moneyness as K/F and as ln(K/F)",
            def: LOG_MONEYNESS_ONE_LINER,
          },
          {
            term: "Delta as a moneyness proxy",
            def: "Desks often quote moneyness in delta instead of K/F. That note lives on the Delta page and later, after delta has been introduced.",
          },
          {
            term: "Hard levels",
            def: `Levels 4 and 5 draw rare but plausible setups: about 2 standard deviations from normal at level 4, 3 at level 5. Normal here is a rate of ${NORMAL.rate.mean}% give or take ${NORMAL.rate.sd} points, a dividend yield of ${NORMAL.div.mean}% give or take ${NORMAL.div.sd} points, and an ATM vol of ${NORMAL.vol.mean}% give or take ${NORMAL.vol.sd} points. Think a vol spike, a very high or very low rate, or a big dividend.`,
          },
        ]}
        afterDefinitions={
          <>
            <p className="mt-3 text-sm text-muted">
              A protective put floors a stock you already own. A covered call caps the upside in
              exchange for the call premium. A collar does both.{" "}
              <StrategiesLink hash={STRATEGY_SECTIONS.protectivePut} />
            </p>
            <GreeksDeeperLink />
          </>
        }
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
    <div className="mt-2">
      {text.split("\n\n").map((paragraph) => (
        <p key={paragraph.slice(0, 48)} className="mt-2 text-sm text-muted">
          {paragraph}
        </p>
      ))}
    </div>
  );
}
