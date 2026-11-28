import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CaseMark, Guide, PageShell, PriceChart, SliderField, num, pct, useDeskModel } from "@/components/desk-ui";
import { priceCase, priceLevel, type PriceLevel } from "@/lib/cases";
import { leverWhy, taleText, type Tale } from "@/lib/price-stories";
import { useDeskStore } from "@/lib/desk-store";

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
  4: "Dividend stays held. The other levers move.",
  5: "No switch is held. All five levers move.",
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
  const caseId = useDeskStore((s) => s.priceCase);
  const rerollPrice = useDeskStore((s) => s.rerollPrice);
  const band = priceCase(caseId);
  const quizLevel = priceLevel(caseId);
  const fixed = band.locks;
  const [caseOn, setCaseOn] = useState(true);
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

  useEffect(() => {
    if (!caseOn) {
      setHolds([]);
      return;
    }
    setHolds(LEVEL_HOLDS[quizLevel]);
    if (fixed.spot != null) setSpot(fixed.spot);
    if (fixed.ratePct != null) setRatePct(fixed.ratePct);
    if (fixed.divPct != null) setDivPct(fixed.divPct);
    if (fixed.days != null) setDays(fixed.days);
  }, [caseOn, caseId, quizLevel, fixed.spot, fixed.ratePct, fixed.divPct, fixed.days, setSpot, setRatePct, setDivPct, setDays]);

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
    setHolds((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  }

  return (
    <PageShell kicker="What the option costs" title="Price" formula="C = e^(−rT) [F N(d1) − K N(d2)]">
      <div className="mb-3">
        <HoldSwitch label="Case" on={caseOn} locked={false} onToggle={toggleCase} />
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
      <div className="mb-3 grid grid-cols-2 gap-2">
        <HoldSwitch label="Spot" on={held.spot} locked={caseOn && levelHolds.includes("spot")} onToggle={() => toggleHold("spot")} />
        <HoldSwitch label="Days" on={held.days} locked={caseOn && levelHolds.includes("days")} onToggle={() => toggleHold("days")} />
        <HoldSwitch label="Rate" on={held.rate} locked={caseOn && levelHolds.includes("rate")} onToggle={() => toggleHold("rate")} />
        <HoldSwitch label="Div" on={held.div} locked={caseOn && levelHolds.includes("div")} onToggle={() => toggleHold("div")} />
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
          task={TASK[level]}
          rows={[{ label: "ATM call", yours: model.atmCall, low: band.low, high: band.high, format: (value) => num(value) }]}
        />
      ) : null}
      <PriceChart />
      <p className="mt-2 text-sm text-muted">
        Forward {num(model.forward)} · call at probe {num(model.probe.call, 2)} · put {num(model.probe.put, 2)}
      </p>
      <div className="mt-2">
        <SliderField label="Spot" hint={leverWhy(tale, "spot", num(spot, 0), held.spot, caseOn && levelHolds.includes("spot"))} value={spot} min={20} max={400} step={1} display={num(spot, 0)} onChange={setSpot} disabled={held.spot} />
        <SliderField label="ATM vol" hint={leverWhy(tale, "vol", pct(atmPct / 100), false, false)} value={atmPct} min={5} max={80} step={0.5} display={pct(atmPct / 100)} onChange={setAtmPct} />
        <SliderField label="Days" hint={leverWhy(tale, "days", `${days} days`, held.days, caseOn && levelHolds.includes("days"))} value={days} min={1} max={365} step={1} display={`${days}d`} onChange={setDays} disabled={held.days} />
        <SliderField label="Rate" hint={leverWhy(tale, "rate", pct(ratePct / 100), held.rate, caseOn && levelHolds.includes("rate"))} value={ratePct} min={0} max={10} step={0.1} display={pct(ratePct / 100)} onChange={setRatePct} disabled={held.rate} />
        <SliderField label="Dividend yield" hint={leverWhy(tale, "div", pct(divPct / 100), held.div, caseOn && levelHolds.includes("div"))} value={divPct} min={0} max={8} step={0.1} display={pct(divPct / 100)} onChange={setDivPct} disabled={held.div} />
      </div>
      <Guide
        steps={[
          "The gold line is the call. The light line is the put. The horizontal axis is still the strike.",
          "The call falls as the strike rises. The put rises. They meet near the forward.",
          "Raise ATM vol and both curves lift. Vol prices uncertainty, not a direction.",
          "Raise spot and the picture slides right, because the forward moved with the spot.",
          "The vertical gold line is the strike being read. The prices under the chart are that strike.",
        ]}
        terms={[
          { term: "Forward", def: "F = S·exp((r−q)T). The no-arbitrage price at expiry after rates and dividends." },
          { term: "Black-76", def: "Prices a European option from F, K, T, and one volatility. Here each strike uses its own σ(K)." },
          { term: "Call", def: "The right to buy at K. Worth more when K is below the forward." },
          { term: "Put", def: "The right to sell at K. Worth more when K is above the forward." },
        ]}
      />
    </PageShell>
  );
}

function Choice({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={"min-h-11 rounded-full border text-sm " + (on ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")}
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

function HoldSwitch({
  label,
  on,
  locked,
  onToggle,
}: {
  label: string;
  on: boolean;
  locked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={locked}
      onClick={onToggle}
      className="flex min-h-11 items-center justify-between gap-2 rounded-full border border-line bg-surface px-3 text-sm"
    >
      <span className={on ? "text-fg" : "text-muted"}>{label}</span>
      <span className={"relative h-5 w-9 shrink-0 rounded-full " + (on ? "bg-brass" : "bg-line")}>
        <span className={"absolute top-0.5 size-4 rounded-full bg-bg " + (on ? "translate-x-4" : "translate-x-0.5")} />
      </span>
    </button>
  );
}
