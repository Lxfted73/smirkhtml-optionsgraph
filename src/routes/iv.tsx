import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CaseMark,
  CaseSwitch,
  ChartDock,
  Guide,
  IvPriceChart,
  IvSmileChart,
  PageShell,
  SliderField,
  num,
  pct,
} from "@/components/desk-ui";
import { IV_HELD, ivRange, type PriceLevelId } from "@/lib/case-ranges";
import { ivWhy } from "@/lib/case-reasons";
import { useCaseClamp } from "@/lib/use-case-clamp";
import { useCaseUrl } from "@/lib/use-case-url";
import { ivCallPrice, ivCase, ivInputs } from "@/lib/cases";
import { ivStart } from "@/lib/case-starts";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { useDeskStore } from "@/lib/desk-store";
import { smileVol } from "@/lib/black76";

export const Route = createFileRoute("/iv")({ component: ImpliedVolPage });

const LEVELS: PriceLevelId[] = [1, 2, 3, 4, 5];

const TASK: Record<PriceLevelId, string> = {
  1: "One at-the-money call. Only vol moves. Match the model price to the market price.",
  2: "One at-the-money call. Only vol moves. The match window is tighter.",
  3: "Three strikes, 90%, 100%, and 110% of the forward. The hidden vols follow a smile. Match each market price. A mild, ordinary smile.",
  4: "Five strikes. A rare but plausible smile: ATM vol, slope, and convexity sit about 2 standard deviations from normal. Match each market price.",
  5: "Five strikes over the widest vol range. A rarer but plausible smile: ATM vol, slope, and convexity sit about 3 standard deviations from normal. Match each market price.",
};

function ImpliedVolPage() {
  const caseId = useDeskStore((s) => s.ivCase);
  const reroll = useDeskStore((s) => s.rerollIv);
  const setCaseNumber = useDeskStore((s) => s.setIvCase);
  const atmPct = useDeskStore((s) => s.atmPct);
  const setAtmPct = useDeskStore((s) => s.setAtmPct);
  const applyIvLevers = useDeskStore((s) => s.applyIvLevers);
  const caseOn = useDeskStore((s) => s.caseOn.iv);
  const setCaseOn = useDeskStore((s) => s.setCaseOn);
  const quiz = ivCase(caseId);
  const hidden = ivInputs(caseId);
  const level = quiz.level;
  useCaseUrl(caseId, setCaseNumber, caseOn);

  const volRange = ivRange(level, "vol", caseOn);
  const [active, setActive] = useState(quiz.rows[0]?.strikePct ?? 100);
  const [vols, setVols] = useState<Record<number, number>>({});
  const [readyId, setReadyId] = useState<number | null>(null);

  useCaseClamp(caseOn, [{ value: atmPct, range: volRange, set: setAtmPct }]);

  useEffect(() => {
    if (!caseOn) {
      setReadyId(null);
      return;
    }
    const start = ivStart(caseId);
    const nextQuiz = ivCase(caseId);
    applyIvLevers(start);
    const next: Record<number, number> = {};
    for (const r of nextQuiz.rows) next[r.strikePct] = start.atmPct;
    setVols(next);
    setActive(nextQuiz.rows[0]?.strikePct ?? 100);
    setReadyId(caseId);
  }, [caseOn, caseId, applyIvLevers]);

  const row = quiz.rows.find((r) => r.strikePct === active) ?? quiz.rows[0];
  const volOf = (strikePct: number) => vols[strikePct] ?? atmPct;
  const modelOf = (strikePct: number) =>
    ivCallPrice(
      IV_HELD.spot,
      IV_HELD.ratePct,
      IV_HELD.divPct,
      IV_HELD.days,
      strikePct,
      volOf(strikePct),
    );

  function setVol(value: number) {
    setAtmPct(value);
    setVols((current) => ({ ...current, [active]: value }));
  }

  function pickStrike(strikePct: number) {
    setActive(strikePct);
    const v = vols[strikePct] ?? atmPct;
    setAtmPct(v);
  }

  const smilePoints = quiz.rows.map((r) => ({
    strikePct: r.strikePct,
    volPct: volOf(r.strikePct),
    inside: (() => {
      const p = modelOf(r.strikePct);
      return p >= r.low && p <= r.high;
    })(),
  }));
  const allInside = smilePoints.every((p) => p.inside);
  const smileCurve = useMemo(() => {
    if (!allInside || quiz.rows.length < 2) return undefined;
    const out = [];
    for (let pctPt = 80; pctPt <= 120; pctPt += 2) {
      const k = Math.log(pctPt / 100);
      out.push({
        strikePct: pctPt,
        volPct: smileVol(k, hidden.atmPct / 100, hidden.slope, hidden.convexity) * 100,
      });
    }
    return out;
  }, [allInside, quiz.rows.length, hidden.atmPct, hidden.slope, hidden.convexity]);

  return (
    <PageShell kicker="The vol the price implies" title="Implied vol" formula="C(σ) = Cmkt">
      <div className="mb-3">
        <CaseSwitch on={caseOn} onToggle={() => setCaseOn("iv", !caseOn)} />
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
      {caseOn && readyId === caseId ? (
        <CaseMark
          caseId={caseId}
          onNew={() => reroll(level)}
          onEnter={setCaseNumber}
          task={TASK[level]}
          rows={quiz.rows.map((r) => ({
            label: `${r.strikePct}% call`,
            yours: modelOf(r.strikePct),
            low: r.low,
            high: r.high,
            format: (v) => num(v),
          }))}
        />
      ) : null}
      <div>
        <ChartDock>
          <IvPriceChart
            market={row.market}
            band={caseOn ? { low: row.low, high: row.high } : undefined}
            volMin={volRange.min}
            volMax={volRange.max}
            strike={row.strike}
            spot={IV_HELD.spot}
            ratePct={IV_HELD.ratePct}
            divPct={IV_HELD.divPct}
            days={IV_HELD.days}
            volPct={volOf(row.strikePct)}
          />
          <p className="mt-1 text-sm text-muted">
            Model {num(modelOf(row.strikePct))} · market {num(row.market)} · vol{" "}
            {pct(volOf(row.strikePct) / 100)} · K {num(row.strike)}
          </p>
        </ChartDock>
        {quiz.rows.length > 1 ? (
          <div className="mt-3">
            <p className="mb-2 text-sm text-muted">
              Pick a strike and move vol until that call matches. Solved IVs plot the smile.
              {allInside ? " The gold curve is σ(k) = σATM + α·k + β·k²." : ""}
            </p>
            <div className="mb-2 flex flex-wrap gap-2">
              {quiz.rows.map((r) => {
                const on = r.strikePct === active;
                const inside = modelOf(r.strikePct) >= r.low && modelOf(r.strikePct) <= r.high;
                return (
                  <button
                    key={r.strikePct}
                    type="button"
                    onClick={() => pickStrike(r.strikePct)}
                    className={
                      "min-h-11 rounded-full border px-3 text-sm " +
                      (on
                        ? "border-brass bg-brass text-bg"
                        : inside
                          ? "border-brass bg-raised text-fg"
                          : "border-line bg-raised text-fg")
                    }
                  >
                    {r.strikePct}%{inside ? " ✓" : ""}
                  </button>
                );
              })}
            </div>
            <IvSmileChart points={smilePoints} curve={smileCurve} />
          </div>
        ) : null}
        <SliderField
          label="Vol"
          definition="vol"
          reason={caseOn ? ivWhy(level) : undefined}
          value={volOf(row.strikePct)}
          min={volRange.min}
          max={volRange.max}
          step={0.5}
          display={pct(volOf(row.strikePct) / 100)}
          onChange={setVol}
        />
        <p className="mt-1 text-sm text-muted">
          Spot {num(IV_HELD.spot, 0)} · {IV_HELD.days}d · rate {pct(IV_HELD.ratePct / 100)} ·
          dividend {pct(IV_HELD.divPct / 100)}
        </p>
      </div>
      <Guide
        purpose={[
          "This page finds implied volatility: the vol that makes Black-76 reproduce a market call price. The market price is printed from a hidden true vol (you do not see that number). You move the vol lever until the model price meets the market price. That vol is the implied vol.",
          "It matters because traders quote options in vol, not in dollars. One number like 25% can be compared across strikes, expiries, and stocks. When several strikes are quoted, the implied vols you find are points on the smile, the same curve the Smile page writes as σ(k) = σATM + α·k + β·k².",
        ]}
        steps={[
          "The horizontal axis is vol, in percent. The vertical axis is the call price, in dollars. The gold curve is the model price C(σ) at every vol.",
          "The dashed line is the market price. The vertical gold line is your vol. Where the curve meets the dashed line is the implied vol.",
          "The shaded strip is the case band. Move vol until the model price sits in the strip.",
          "At harder levels you get several strikes. Pick one, match its price, then the next. Your IVs plot as points against strike. When every strike is inside, the gold smile σ(k) appears so you can see what you traced.",
        ]}
        terms={[
          {
            term: "Implied vol",
            def: "The σ that makes C(σ) equal the market price. It is the price, written in vol units. Nobody observes it directly.",
          },
          {
            term: "Market price",
            def: "The call price the case printed from a hidden true vol. You match it; you are not told the vol that made it.",
          },
          {
            term: "Smile points",
            def: "At several strikes, each implied vol is one point. Together they form the smile σ(k) = σATM + α·k + β·k².",
          },
        ]}
        equations={PAGE_EQUATIONS.iv}
      />
    </PageShell>
  );
}
