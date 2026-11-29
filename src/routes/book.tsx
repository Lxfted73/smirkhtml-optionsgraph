import { useEffect, useMemo, useState } from "react";
import { dockPart } from "@/lib/dock-target";
import { createFileRoute } from "@tanstack/react-router";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  CaseMark,
  ChartDock,
  DockTarget,
  ChartFrame,
  Guide,
  PageShell,
  SliderField,
  num,
} from "@/components/desk-ui";
import { ModeTabs, TypePanel, parseTypedNumber } from "@/components/type-panel";
import { BLACK76_TERM, GreeksDeeperLink } from "@/components/deeper-notes";
import { StrategiesLink } from "@/components/strategies-link";
import { STRATEGY_SECTIONS } from "@/lib/strategies";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { useDeskStore } from "@/lib/desk-store";
import { useCaseUrl } from "@/lib/use-case-url";
import { useTypeMode, useTypedGuess } from "@/lib/use-type-mode";
import { missToBand, typeOutputMessage } from "@/lib/type-mode";
import { typeChartLit } from "@/lib/chart-lit";
import { HELD_FORMAT, type HeldVar } from "@/lib/type-held";
import { CASE_LEVELS } from "@/lib/case-number";
import {
  BOOK_KIND_NAMES,
  CONTRACT_MULTIPLIER,
  VEGA_LIMIT_TRAVEL,
  bookCase,
  bookStart,
  bookStory,
  bookTaskLine,
  bookTypeSteps,
  limitDelta,
  optionAt,
  positionDelta,
  positionValue,
  sign,
  tradeVega,
  type BookCase,
} from "@/lib/book-cases";

export const Route = createFileRoute("/book")({ component: BookPage });

const AXIS = { stroke: "var(--color-muted)", fontSize: 11 };
const GRID = { stroke: "var(--color-line)" };

const shares = (v: number) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v)).toLocaleString("en-US")} sh`;
const dollars = (v: number) =>
  `${v < 0 ? "−" : v > 0 ? "+" : ""}$${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

function BookPage() {
  const caseId = useDeskStore((s) => s.bookCase);
  const reroll = useDeskStore((s) => s.rerollBook);
  const setCaseNumber = useDeskStore((s) => s.setBookCase);
  useCaseUrl(caseId, setCaseNumber, true);
  const c = useMemo(() => bookCase(caseId), [caseId]);
  const level = c.level;
  const { mode, setMode, typed } = useTypeMode();
  const guess = useTypedGuess();
  const [answer, setAnswer] = useState(0);
  const [strikePct, setStrikePct] = useState(100);
  const [days, setDays] = useState(c.market.days);

  useEffect(() => {
    const start = bookStart(caseId);
    setAnswer(start.answer);
    setStrikePct(start.strikePct);
    setDays(start.days);
    guess.reset();
  }, [caseId, guess.reset]);

  const isAnswer = Boolean(c.answer);
  const fmt = (v: number) => (c.answer?.unit === "$" ? dollars(v) : shares(v));
  const lastValue = (() => {
    const s = guess.latest?.summary;
    if (s == null) return null;
    const v = Number(s);
    return Number.isFinite(v) ? v : null;
  })();

  function check(value: number) {
    const a = c.answer!;
    const { miss, inside } = missToBand(value, a.low, a.high);
    const width = a.high - a.low;
    guess.push({
      // Coarse on every level: an exact miss would hand over the answer in one try.
      message: typeOutputMessage(
        miss,
        inside,
        { level: 1, caseOn: true },
        { unit: "", digits: 0, aLot: width * 4, aBit: width },
      ),
      summary: String(value),
      inside,
    });
  }

  function submitTyped() {
    if (isAnswer) {
      const a = c.answer!;
      const parsed = parseTypedNumber(guess.drafts.answer ?? "", a.range.min, a.range.max);
      if (typeof parsed === "string") {
        guess.setError(parsed);
        return;
      }
      setAnswer(parsed);
      check(parsed);
      return;
    }
    const t = VEGA_LIMIT_TRAVEL;
    const k = parseTypedNumber(
      guess.drafts.strike ?? "",
      t.strikePct.range.min,
      t.strikePct.range.max,
    );
    const d = parseTypedNumber(guess.drafts.days ?? "", t.days.range.min, t.days.range.max);
    if (typeof k === "string" || typeof d === "string") {
      guess.setError(typeof k === "string" ? k : (d as string));
      return;
    }
    setStrikePct(k);
    setDays(d);
    const l = c.limit!;
    const v = tradeVega(c, k, d);
    const vegaMiss = missToBand(v, l.capLow, l.cap);
    const deltaMiss = l.delta ? missToBand(limitDelta(c, k, d), l.delta.low, l.delta.high) : null;
    const inside = vegaMiss.inside && (deltaMiss?.inside ?? true);
    const msg =
      !vegaMiss.inside || !deltaMiss
        ? `Vega ${typeOutputMessage(vegaMiss.miss, vegaMiss.inside, { level, caseOn: true }, { unit: "$/pt", digits: 2, aLot: l.cap * 0.3, aBit: l.cap * 0.08 })}`
        : `Delta ${typeOutputMessage(deltaMiss.miss, deltaMiss.inside, { level, caseOn: true }, { unit: "shares", digits: 0, aLot: 200, aBit: 40 })}`;
    guess.push({ message: inside ? "Inside." : msg, summary: `K ${k}% · ${d}d`, inside });
  }

  // Live values for the vega-limit levers.
  const liveVega = c.limit ? tradeVega(c, strikePct, days) : 0;
  const liveDelta = c.limit ? limitDelta(c, strikePct, days) : 0;
  const limitInside =
    c.limit != null &&
    liveVega >= c.limit.capLow &&
    liveVega <= c.limit.cap &&
    (!c.limit.delta || (liveDelta >= c.limit.delta.low && liveDelta <= c.limit.delta.high));

  const checkedInside = Boolean(guess.latest?.inside) && !guess.dirty;
  const inside = isAnswer ? checkedInside : typed ? checkedInside : limitInside;
  const lit = typeChartLit({
    caseOn: true,
    typed: typed || isAnswer,
    hasGuess: !guess.pending,
    dirty: guess.dirty,
    inside,
  });

  const rows = isAnswer
    ? [
        {
          label: c.answer!.label,
          yours: lastValue ?? c.answer!.low - (c.answer!.high - c.answer!.low),
          yoursLabel: lastValue == null ? "—" : undefined,
          low: c.answer!.low,
          high: c.answer!.high,
          format: fmt,
          hideBand: true,
        },
      ]
    : [
        {
          label: "Trade vega, $ per vol point",
          yours: typed && guess.pending ? c.limit!.capLow - c.limit!.cap : liveVega,
          yoursLabel: typed && guess.pending ? "—" : undefined,
          low: c.limit!.capLow,
          high: c.limit!.cap,
          format: (v: number) => `$${v.toFixed(2)}`,
        },
        ...(c.limit!.delta
          ? [
              {
                label: "Book delta, shares",
                yours: typed && guess.pending ? c.limit!.delta.low - 50 : liveDelta,
                yoursLabel: typed && guess.pending ? "—" : undefined,
                low: c.limit!.delta.low,
                high: c.limit!.delta.high,
                format: shares,
              },
            ]
          : []),
      ];

  const held = heldFor(c);

  return (
    <PageShell
      kicker="Running the book"
      title="Book"
      formula="Greeks as tools: hedge, explain, stay inside limits"
    >
      <p className="mb-3 text-sm text-muted" data-testid="book-intro">
        You run an options book on a desk. Each case is one task from a desk day, worked with the
        Greeks and checked against Black-76. Clients and numbers are illustrative. For teaching, not
        advice.
      </p>
      <div className="mb-3 grid grid-cols-5 gap-1" data-testid="book-levels">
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
      <ModeTabs mode={mode} onChange={setMode} compact />
      <p className="mb-1 text-xs tracking-[0.16em] text-brass uppercase" data-testid="book-kind">
        {BOOK_KIND_NAMES[c.kind]}
      </p>
      <CaseMark
        caseId={caseId}
        onNew={() => reroll(level)}
        onEnter={setCaseNumber}
        scenario={bookStory(c)}
        task={bookTaskLine(c)}
        rows={rows}
      />
      <div>
        <ChartDock lit={lit} inside={inside} pulseKey={caseId}>
          <BookChart c={c} strikePct={strikePct} days={days} />
          <DockTarget
            testId="book-dock-target"
            parts={rows.map((row) =>
              dockPart({
                name:
                  row.label === "Trade vega, $ per vol point"
                    ? "Vega"
                    : row.label === "Book delta, shares"
                      ? "Delta"
                      : row.label,
                value: row.yoursLabel === "—" ? null : row.yours,
                low: row.low,
                high: row.high,
                format: row.format,
                hideBand: "hideBand" in row && Boolean(row.hideBand),
                checkedInside,
              }),
            )}
          />
          <p className="mt-0.5 text-xs text-muted" data-testid="book-chart-caption">
            {chartCaption(c)}
          </p>
        </ChartDock>
        {typed ? (
          <TypePanel
            fields={
              isAnswer
                ? [
                    {
                      key: "answer",
                      label: c.answer!.unit === "$" ? "Your answer, $" : "Your answer, shares",
                      min: c.answer!.range.min,
                      max: c.answer!.range.max,
                      signed: true,
                    },
                  ]
                : [
                    { key: "strike", label: "Strike, % of spot", min: 80, max: 120, suffix: "%" },
                    { key: "days", label: "Days to expiry", min: 7, max: 365, suffix: "d" },
                  ]
            }
            drafts={guess.drafts}
            onDraft={guess.onDraft}
            onSubmit={submitTyped}
            error={guess.error}
            latest={guess.latest}
            history={guess.history.map((h) => ({
              ...h,
              summary:
                isAnswer && Number.isFinite(Number(h.summary)) ? fmt(Number(h.summary)) : h.summary,
            }))}
            band={
              c.limit
                ? {
                    text: `Vega band $${c.limit.capLow.toFixed(2)} to $${c.limit.cap.toFixed(2)}${c.limit.delta ? ` · delta ${c.limit.delta.low} to ${c.limit.delta.high} shares` : ""}`,
                  }
                : undefined
            }
            steps={bookTypeSteps(c)}
            held={held}
          />
        ) : isAnswer ? (
          <AnswerPad
            c={c}
            value={answer}
            onChange={(v) => {
              setAnswer(v);
              guess.onDraft("slide", String(v));
            }}
            onCheck={() => check(answer)}
            latest={guess.latest}
            dirty={guess.dirty}
            count={guess.history.length}
          />
        ) : (
          <div className="mt-3" data-testid="book-levers">
            <p className="mb-1 text-xs tracking-wide text-brass uppercase">
              Case levers · what you suggest to the client
            </p>
            <SliderField
              label="Strike, % of spot"
              definition="strike"
              definitionText="The strike you suggest, as a percent of today's stock price. Near 100% the option is at the money, where vega is largest."
              value={strikePct}
              min={VEGA_LIMIT_TRAVEL.strikePct.range.min}
              max={VEGA_LIMIT_TRAVEL.strikePct.range.max}
              step={1}
              display={`${strikePct}% · K ${num((strikePct / 100) * c.market.spot)}`}
              onChange={setStrikePct}
            />
            <SliderField
              label="Days to expiry"
              definition="days"
              value={days}
              min={VEGA_LIMIT_TRAVEL.days.range.min}
              max={VEGA_LIMIT_TRAVEL.days.range.max}
              step={1}
              display={`${days}d`}
              onChange={setDays}
            />
          </div>
        )}
        {inside ? <Reveal c={c} strikePct={strikePct} days={days} /> : null}
      </div>
      <Guide
        purpose={[
          "This page puts the Greeks to work. Each case is a task someone running an options book does: size a hedge, say what a vol drop costs, explain yesterday's P&L, rebalance after a jump, or fit a client's trade under a vega limit.",
          "It matters because desks use the Greeks as tools, not as trivia. A Greek is a quick, local estimate; a full Black-76 reprice is the check. Once you are inside, the card shows both, so you can see where the estimate holds and where it drifts (big moves, short tenors).",
        ]}
        steps={[
          "Read the story first: who the client is and what the book holds. The task line under it lists every held number you need.",
          "Hedge, P&L explain and rebalance cases draw the book's position value (all contracts, in dollars) against the stock price. The curve is brass for calls and white for puts. The dashed line is the tangent at today's price: its slope is the book's delta. A dotted vertical marks the moved price when the task has one.",
          "Event vega cases draw the position value against implied vol. The dashed tangent's slope is the position's vega; the dotted vertical marks vol after the drop.",
          "Vega limit cases draw the trade's vega against the strike at the expiry you chose. The shaded strip is the allowed band, up to the limit. Move the strike and the days until your dot sits in the strip.",
          "Slide: set your answer with the slider and the ± buttons, then Check. Type: type it and Submit. On answer cases the band stays hidden until you are inside, because the band would give the answer away.",
        ]}
        terms={[
          {
            term: "Forward (from Forward)",
            def: "F = S·exp((r−q)T): the price for delivery at expiry. Black-76 prices off it.",
          },
          BLACK76_TERM,
          {
            term: "Delta (from Delta)",
            def: "How much an option moves for a $1 move. Here it is spot delta, per share: exp(−qT)·N(d1) for a call, minus exp(−qT)·N(−d1) for a put.",
          },
          {
            term: "Implied vol (from IV)",
            def: "The vol that makes the model price match the market price. Event cases start with it bid up ahead of the news.",
          },
          {
            term: "Gamma, vega, theta (from Greeks)",
            def: "Gamma: how much delta changes per $1. Vega: dollars per share per vol point. Theta: dollars per share per calendar day, everything else held.",
            after: (
              <>
                {" "}
                <GreeksDeeperLink inline label="More on Greeks →" hash="definitions" />
              </>
            ),
          },
          {
            term: "Delta hedge (from Strategies)",
            def: "Holding shares against options so small moves in the stock roughly cancel.",
            after: (
              <>
                {" "}
                <StrategiesLink hash={STRATEGY_SECTIONS.delta} />
              </>
            ),
          },
          {
            term: "Book",
            def: "All the positions one trader is responsible for. Running the book means quoting clients, hedging, explaining the P&L and staying inside the risk limits.",
          },
          {
            term: "Contract multiplier",
            def: "One listed equity option contract covers 100 shares. A per-share Greek times contracts times 100 is the position's Greek.",
          },
          {
            term: "Long and short",
            def: "Long: the book owns the options. Short: the book sold them (here, to a client). A short position's Greeks are the long ones with the sign flipped.",
          },
          {
            term: "Delta-flat",
            def: "The book's options delta plus its shares add to zero, so a small stock move barely changes the book's value.",
          },
          {
            term: "Event vega (vol crush)",
            def: "Implied vol is often bid up before scheduled news such as earnings and falls after it. Position vega times the drop in points estimates what the book gains or loses.",
          },
          {
            term: "P&L explain",
            def: "Splitting a day's change in value into pieces: delta × move, plus ½ gamma × move², plus theta × days. What is left over against a full reprice is what the Greeks did not capture.",
          },
          {
            term: "Rebalance",
            def: "After the stock moves, delta has changed (that change is gamma at work), so the old hedge is no longer flat. Trade shares to get flat again.",
          },
          {
            term: "Vega limit",
            def: "A cap risk sets on how much vega a trade may add. Vega is largest near the money and grows with time to expiry.",
          },
        ]}
        afterDefinitions={<GreeksDeeperLink />}
        equations={PAGE_EQUATIONS.book}
      />
    </PageShell>
  );
}

function heldFor(c: BookCase): HeldVar[] {
  const m = c.market;
  const out: HeldVar[] = [
    { key: "position", label: "Book", value: `${c.position} ${c.contracts} ${c.side}s` },
    { key: "spot", label: "Spot", value: HELD_FORMAT.spot(m.spot) },
  ];
  if (c.answer) out.push({ key: "strike", label: "Strike", value: String(c.strike) });
  out.push(
    { key: "days", label: "Tenor", value: HELD_FORMAT.tenor(m.days) },
    { key: "vol", label: "Vol", value: HELD_FORMAT.vol(m.volPct) },
    { key: "rate", label: "Rate", value: HELD_FORMAT.pctPerYear(m.ratePct) },
    { key: "div", label: "Yield", value: HELD_FORMAT.pctPerYear(m.divPct) },
  );
  if (c.spotMove != null)
    out.push({
      key: "move",
      label: "Move",
      value: `${c.spotMove >= 0 ? "+" : "−"}$${Math.abs(c.spotMove)}`,
    });
  if (c.daysPassed != null)
    out.push({ key: "dt", label: "Days passed", value: String(c.daysPassed) });
  if (c.volDrop != null) out.push({ key: "drop", label: "Vol drop", value: `${c.volDrop} pts` });
  if (c.hedgeShares != null)
    out.push({ key: "hedge", label: "Hedge held", value: shares(c.hedgeShares) });
  if (c.limit)
    out.push({ key: "cap", label: "Vega limit", value: `$${c.limit.cap.toFixed(2)}/pt` });
  // Vega-limit: strike and days are the answer, so they are not held.
  return c.limit ? out.filter((v) => v.key !== "days") : out;
}

function chartCaption(c: BookCase): string {
  const what = c.side === "call" ? "calls (brass)" : "puts (white)";
  switch (c.kind) {
    case "hedge":
      return `Book value vs stock price, ${what}. Dashed: tangent at $${c.market.spot}, slope = book delta.`;
    case "pnl-explain":
      return `Book value vs stock price, today (solid) and ${c.daysPassed}d later (faint). Dotted: the moved price.`;
    case "rebalance":
      return `Book value vs stock price. Dashed: tangent at the old price. Dotted: the new price; the curve's slope there is the new delta.`;
    case "event-vega":
      return `Book value vs implied vol, ${what}. Dashed: tangent at ${c.market.volPct}%, slope = vega. Dotted: after the drop.`;
    case "vega-limit":
      return `Trade vega vs strike at your expiry, ${what}. Strip: the allowed band.`;
  }
}

function BookChart({ c, strikePct, days }: { c: BookCase; strikePct: number; days: number }) {
  const color = c.side === "call" ? "var(--color-brass)" : "var(--color-put)";
  const data = useMemo(() => chartData(c, days), [c, days]);
  const x0 =
    c.kind === "event-vega" ? c.market.volPct : c.kind === "vega-limit" ? strikePct : c.market.spot;
  const moved =
    c.kind === "event-vega"
      ? c.market.volPct - (c.volDrop ?? 0)
      : c.spotMove != null
        ? c.market.spot + c.spotMove
        : null;
  return (
    <ChartFrame compact="tight">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID.stroke} vertical={false} />
          <XAxis
            dataKey="x"
            type="number"
            domain={["dataMin", "dataMax"]}
            tick={AXIS}
            stroke={AXIS.stroke}
            tickFormatter={(v: number) =>
              c.kind === "event-vega" || c.kind === "vega-limit" ? `${v}%` : `$${v.toFixed(0)}`
            }
          />
          <YAxis
            tick={AXIS}
            stroke={AXIS.stroke}
            width={48}
            domain={
              c.limit
                ? [0, (dataMax: number) => Math.ceil(Math.max(dataMax, c.limit!.cap) * 1.1)]
                : ["auto", "auto"]
            }
            tickFormatter={(v: number) =>
              Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)
            }
          />
          {c.limit ? (
            <ReferenceArea
              y1={c.limit.capLow}
              y2={c.limit.cap}
              fill="var(--color-brass)"
              fillOpacity={0.18}
            />
          ) : null}
          {c.limit ? (
            <ReferenceLine y={c.limit.cap} stroke="var(--color-brass)" strokeDasharray="5 4" />
          ) : null}
          {moved != null ? (
            <ReferenceLine x={moved} stroke="var(--color-muted)" strokeDasharray="2 3" />
          ) : null}
          {c.kind !== "vega-limit" ? (
            <ReferenceLine x={x0} stroke="var(--color-muted)" strokeOpacity={0.5} />
          ) : null}
          {c.kind === "pnl-explain" ? (
            <Line
              type="monotone"
              dataKey="later"
              stroke={color}
              strokeOpacity={0.4}
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
          ) : null}
          <Line
            type="monotone"
            dataKey="y"
            stroke={color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          {c.kind !== "vega-limit" ? (
            <Line
              type="linear"
              dataKey="tangent"
              stroke="var(--color-muted)"
              strokeDasharray="5 4"
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
          ) : (
            <ReferenceDot
              x={strikePct}
              y={tradeVega(c, strikePct, days)}
              r={5}
              fill={color}
              stroke="var(--color-bg)"
              strokeWidth={1.5}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

function chartData(c: BookCase, days: number) {
  const m = c.market;
  const out: { x: number; y: number; tangent?: number; later?: number }[] = [];
  if (c.kind === "vega-limit") {
    for (let k = 80; k <= 120; k++) out.push({ x: k, y: tradeVega(c, k, days) });
    return out;
  }
  if (c.kind === "event-vega") {
    const v0 = positionValue(c, m);
    const vega = sign(c) * c.contracts * CONTRACT_MULTIPLIER * optionAt(c.side, m, c.strike).vega;
    const lo = Math.max(5, m.volPct - 30);
    for (let v = lo; v <= m.volPct + 10; v++) {
      out.push({
        x: v,
        y: positionValue(c, { ...m, volPct: v }),
        tangent: v0 + vega * (v - m.volPct),
      });
    }
    return out;
  }
  const v0 = positionValue(c, m);
  const d0 = positionDelta(c, m);
  for (let i = 0; i <= 40; i++) {
    const s = m.spot * (0.8 + (0.4 * i) / 40);
    const x = Number(s.toFixed(2));
    out.push({
      x,
      y: positionValue(c, { ...m, spot: s }),
      tangent: v0 + d0 * (s - m.spot),
      later:
        c.kind === "pnl-explain"
          ? positionValue(c, { ...m, spot: s, days: m.days - (c.daysPassed ?? 0) })
          : undefined,
    });
  }
  return out;
}

function AnswerPad({
  c,
  value,
  onChange,
  onCheck,
  latest,
  dirty,
  count,
}: {
  c: BookCase;
  value: number;
  onChange: (v: number) => void;
  onCheck: () => void;
  latest?: { message: string; inside: boolean };
  dirty: boolean;
  count: number;
}) {
  const a = c.answer!;
  const big = a.range.max >= 2000 ? 100 : 10;
  const clamp = (v: number) => Math.min(a.range.max, Math.max(a.range.min, Math.round(v)));
  const fmt = a.unit === "$" ? dollars : shares;
  return (
    <div className="mt-3 rounded-card border border-line bg-surface p-3" data-testid="book-answer">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-fg">{a.label}</span>
        <span
          className="font-serif text-2xl text-brass tabular-nums"
          data-testid="book-answer-value"
        >
          {fmt(value)}
        </span>
      </div>
      <input
        type="range"
        aria-label={a.label}
        min={a.range.min}
        max={a.range.max}
        step={a.step}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="mt-2 w-full accent-[var(--color-brass)]"
      />
      <div className="mt-2 grid grid-cols-4 gap-1">
        {[-big, -1, 1, big].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onChange(clamp(value + d))}
            className="min-h-11 rounded-full border border-line bg-raised text-sm text-fg tabular-nums"
          >
            {d > 0 ? `+${d}` : `−${Math.abs(d)}`}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onCheck}
        data-testid="book-check"
        className="mt-2 min-h-11 w-full rounded-full border border-brass bg-brass text-sm text-bg"
      >
        Check
      </button>
      {latest && !dirty ? (
        <p
          className={"mt-2 text-sm " + (latest.inside ? "text-brass" : "text-fg")}
          data-testid="book-feedback"
        >
          {latest.message}
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted">
          Set your answer, then Check. {count ? `${count} checked so far.` : ""}
        </p>
      )}
    </div>
  );
}

/** After the learner is inside: the Greeks answer next to the full Black-76 reprice. */
function Reveal({ c, strikePct, days }: { c: BookCase; strikePct: number; days: number }) {
  const n = c.contracts * CONTRACT_MULTIPLIER;
  const one = optionAt(c.side, c.market, c.strike);
  let text = "";
  switch (c.kind) {
    case "hedge":
      text = `Exact: ${shares(c.answer!.value)}. One ${c.side} has spot delta ${one.delta.toFixed(3)}; the book holds ${sign(c) > 0 ? "+" : "−"}${n} option-shares, so its delta is ${shares(-c.answer!.value)} and the hedge is the opposite.`;
      break;
    case "event-vega":
      text = `Vega estimate ${dollars(c.answer!.value)}. Full Black-76 reprice at the lower vol: ${dollars(c.reprice!)}. The gap, ${dollars(c.reprice! - c.answer!.value)}, is vega changing as vol moves (vol convexity).`;
      break;
    case "pnl-explain":
      text = `Greeks explain ${dollars(c.answer!.value)}. Full Black-76 reprice: ${dollars(c.reprice!)}. Unexplained: ${dollars(c.reprice! - c.answer!.value)}, from terms beyond gamma and from theta and delta changing over the days.`;
      break;
    case "rebalance":
      text = `Exact from the new delta: ${shares(c.answer!.value)}. Gamma first guess (−n·m·Γ·dS): ${shares(c.gammaGuess!)}. They differ because gamma itself changes as the stock moves.`;
      break;
    case "vega-limit": {
      const v = tradeVega(c, strikePct, days);
      text = `Your trade: strike ${strikePct}% of spot, ${days} days, vega $${v.toFixed(2)} per vol point against a $${c.limit!.cap.toFixed(2)} limit. Book delta ${shares(limitDelta(c, strikePct, days))}. Other strike and expiry pairs also fit.`;
      break;
    }
  }
  return (
    <p
      className="mt-3 rounded-card border border-line bg-surface p-3 text-sm text-fg"
      data-testid="book-reveal"
    >
      {text} <span className="text-muted">For teaching, not advice.</span>
    </p>
  );
}
