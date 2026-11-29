import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartFrame,
  Guide,
  PageShell,
  num,
  pct,
} from "@/components/desk-ui";
import { BLACK76_TERM, GreeksDeeperLink } from "@/components/deeper-notes";
import { PriceMoneynessLink } from "@/components/moneyness-link";
import { appHref } from "@/lib/app-href";
import { PAGE_EQUATIONS } from "@/lib/equations";
import { MONEYNESS_ONE_LINER } from "@/lib/moneyness";
import {
  STRATEGY_IDS,
  STRATEGY_SECTIONS,
  type StrategyId,
  deltaHedgeAt,
  payoffPoints,
  strategyBook,
  strategyPayoff,
  strategyPnl,
  strategyPremium,
} from "@/lib/strategies";

export const Route = createFileRoute("/strategies")({ component: StrategiesPage });

const book = strategyBook();
const START_HEDGE = deltaHedgeAt(book, book.spot);

const LABELS: Record<StrategyId, string> = {
  "protective-put": "Protective put",
  "covered-call": "Covered call",
  collar: "Collar",
};

const AXIS = { stroke: "var(--color-muted)", fontSize: 12 };
const GRID = { stroke: "var(--color-line)" };

function StrategiesPage() {
  const [kind, setKind] = useState<StrategyId>("protective-put");
  const [expiry, setExpiry] = useState(100);
  const [moved, setMoved] = useState(book.spot + 5);
  const points = useMemo(() => chartPoints(kind), [kind]);
  const premium = strategyPremium(kind, book.put, book.call);
  const payoff = strategyPayoff(expiry, kind, book.putStrike, book.callStrike);
  const pnl = strategyPnl(expiry, kind, book);
  const stockPnl = expiry - book.spot;
  const nowHedge = deltaHedgeAt(book, moved);
  const callAdjust = nowHedge.callsToSell - START_HEDGE.callsToSell;
  const putAdjust = nowHedge.putsToBuy - START_HEDGE.putsToBuy;

  return (
    <PageShell
      kicker="How positions offset risk"
      title="Strategies"
      formula="A hedge shrinks a risk you already have."
    >
      <p className="mb-2 text-sm text-muted">For teaching, not advice.</p>
      <p className="mb-4 text-base text-fg">
        The pages before this one price a single option. This page puts options next to a
        stock you already hold, and shows what the package is worth at expiry. The numbers
        below are an illustrative book: spot ${num(book.spot, 0)}, {book.days} days,{" "}
        {pct(book.vol)} vol, rate {pct(book.rate)}, dividend {pct(book.dividend)}, computed
        from Black-76. There are no cases or quizzes here.
      </p>

      <Section id={STRATEGY_SECTIONS.hedge} title="What a hedge is">
        <p>
          A hedge is a second position that moves the other way from a risk you already
          have. If you own the stock, a put rises when the stock falls; a short call gives
          up some upside in exchange for a credit today. The hedge is not a forecast, and
          it is not a way to make the risk disappear for free. It changes the shape of
          what you can gain or lose.
        </p>
      </Section>

      <Section id="explore-payoff" title="Explore the payoff">
        <p className="mb-3">
          Each package starts with 100 shares bought at ${num(book.spot, 0)}. The gold
          curve is the profit or loss of the hedge at expiry, after the option premium.
          The dashed white line is the stock alone. Drag the stock at expiry to read a
          point. This is a teaching picture: the premium is not grown forward.
        </p>
        <div className="mb-3 grid grid-cols-3 gap-1" role="tablist" aria-label="Strategy">
          {STRATEGY_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={kind === id}
              data-testid={`strategy-chip-${id}`}
              onClick={() => setKind(id)}
              className={
                "min-h-11 rounded-full border px-2 text-sm " +
                (kind === id ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
              }
            >
              {LABELS[id]}
            </button>
          ))}
        </div>
        <ChartFrame>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID.stroke} vertical={false} />
              <XAxis
                dataKey="stock"
                type="number"
                domain={[70, 130]}
                tick={AXIS}
                stroke={AXIS.stroke}
                tickFormatter={(v: number) => v.toFixed(0)}
              />
              <YAxis
                tick={AXIS}
                stroke={AXIS.stroke}
                width={40}
                tickFormatter={(v: number) => v.toFixed(0)}
              />
              <ReferenceLine y={0} stroke="var(--color-muted)" strokeDasharray="3 3" />
              <ReferenceLine x={book.spot} stroke="var(--color-muted)" strokeDasharray="2 3" />
              {kind !== "covered-call" ? (
                <ReferenceLine x={book.putStrike} stroke="var(--color-put)" strokeDasharray="2 3" />
              ) : null}
              {kind !== "protective-put" ? (
                <ReferenceLine x={book.callStrike} stroke="var(--color-brass)" strokeDasharray="2 3" />
              ) : null}
              <ReferenceLine x={expiry} stroke="var(--color-brass)" />
              <Line
                type="linear"
                dataKey="stockOnlyPnl"
                name="Stock only"
                stroke="var(--color-put)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="linear"
                dataKey="pnl"
                name={LABELS[kind]}
                stroke="var(--color-brass)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
        <p className="mt-1 text-sm text-muted" data-testid="strategy-readout">
          At expiry S = {num(expiry, 0)}: package {num(payoff)} a share · {LABELS[kind]} P/L{" "}
          {signed(pnl)} a share ({signed(pnl * book.shares)} on {book.shares} shares) · stock
          only {signed(stockPnl)}. Today’s option {premium >= 0 ? "cost" : "credit"}{" "}
          {num(Math.abs(premium))} a share.
        </p>
        <label className="mt-3 block">
          <span className="mb-1 flex items-center justify-between text-sm">
            <span className="text-fg">Stock at expiry</span>
            <span className="font-serif text-fg tabular-nums">${num(expiry, 0)}</span>
          </span>
          <input
            type="range"
            min={70}
            max={130}
            step={1}
            value={expiry}
            aria-label="Stock at expiry"
            onChange={(event) => setExpiry(Number(event.target.value))}
            className="w-full"
          />
        </label>
        <p className="mt-2 text-xs text-muted">
          Gold is the hedge. White dashed is the stock alone. The vertical gold line is
          the expiry price you picked. A white dashed mark is the ${num(book.putStrike, 0)}{" "}
          put strike; a gold dashed mark is the ${num(book.callStrike, 0)} call strike.
        </p>
      </Section>

      <Section id={STRATEGY_SECTIONS.protectivePut} title="Protective put">
        <p>
          You keep the shares and buy a put struck at ${num(book.putStrike, 0)}. At expiry
          the package is worth at least that strike: if the stock finishes below it, the
          put makes up the difference. If the stock finishes above it, the put expires
          worthless and you still have the shares.
        </p>
        <p className="mt-2">
          <strong className="text-fg">Cost. </strong>
          The put is {num(book.put)} a share today, or {num(book.put * book.shares)} for{" "}
          {book.shares} shares, from Black-76 on this book. That premium is the price of
          the floor. The P/L curve sits below a bare stock position by about that much
          when the stock rallies, and it flattens below ${num(book.putStrike, 0)}.
        </p>
        <p className="mt-2">
          <strong className="text-fg">When people look at it. </strong>
          When they already own the stock and want a named floor for a while, and are
          willing to pay the put for that insurance. It does not remove every risk: the
          stock can still go sideways and the put can expire worthless.
        </p>
      </Section>

      <Section id={STRATEGY_SECTIONS.coveredCall} title="Covered call">
        <p>
          You keep the shares and sell a call struck at ${num(book.callStrike, 0)}. You
          take in the call premium today. At expiry, if the stock is below the strike you
          keep the shares and the credit. If it is above, the call is exercised and your
          upside stops at the strike.
        </p>
        <p className="mt-2">
          <strong className="text-fg">Cost. </strong>
          This one pays you: the call is {num(book.call)} a share, or{" "}
          {num(book.call * book.shares)} on {book.shares} shares. That credit lowers the
          break-even a little, and it caps the package at ${num(book.callStrike, 0)} plus
          the credit already received.
        </p>
        <p className="mt-2">
          <strong className="text-fg">When people look at it. </strong>
          When they already own the stock, can live with a cap at the call strike, and
          want to take in premium. The trade-off is simple: income today, less upside
          later.
        </p>
      </Section>

      <Section id={STRATEGY_SECTIONS.collar} title="Collar">
        <p>
          A collar is both of the above at once: long the stock, long the ${num(book.putStrike, 0)}{" "}
          put, short the ${num(book.callStrike, 0)} call. You buy a floor and sell a cap.
          At expiry the package lives between those two strikes.
        </p>
        <p className="mt-2">
          <strong className="text-fg">Cost. </strong>
          The net premium is the put minus the call: {num(book.put)} − {num(book.call)} ={" "}
          {signed(book.put - book.call)} a share, or {signed((book.put - book.call) * book.shares)}{" "}
          on {book.shares} shares. On this book the short call more than pays for the put,
          so the collar has a small net credit, and it is cheaper than the protective put
          alone ({num(book.put)} a share).
        </p>
        <p className="mt-2">
          <strong className="text-fg">When people look at it. </strong>
          When they want a floor and are willing to sell some upside to help pay for it.
          The width between the strikes is the room that is left to move.
        </p>
      </Section>

      <Section id={STRATEGY_SECTIONS.delta} title="Delta hedging">
        <p>
          The three packages above are static: you set them and wait until expiry. A
          delta hedge is different. It is a running offset. Delta — the same number as on
          the Delta page, here the <em>spot</em> delta versus S — says how many shares
          one option acts like, for a small move. The aim is to bring the net delta of
          shares plus options near zero, then adjust as delta changes.
        </p>
        <p className="mt-2">
          This page’s example uses the at-the-money call and put, struck at the forward
          F = {num(book.atmStrike)}, because that is the natural ATM in this app. Spot
          call delta is {book.atmCallDelta.toFixed(3)}; spot put delta is{" "}
          {book.atmPutDelta.toFixed(3)}.
        </p>
        <p className="mt-2">
          <strong className="text-fg">Dollar example. </strong>
          You hold {book.shares} shares at ${num(book.spot, 0)}, so ${num(book.shares * book.spot, 0)}{" "}
          of stock. Each one-share ATM call has delta {book.atmCallDelta.toFixed(3)} and
          costs {num(book.atmCall)}. To offset the {book.shares} shares you sell{" "}
          {num(START_HEDGE.callsToSell, 1)} of those calls ({num(START_HEDGE.callContracts, 2)}{" "}
          listed 100-share contracts): {book.shares} − {num(START_HEDGE.callsToSell, 1)} ×{" "}
          {book.atmCallDelta.toFixed(3)} ≈ 0. Or you buy {num(START_HEDGE.putsToBuy, 1)} ATM
          puts ({num(START_HEDGE.putContracts, 2)} contracts), because each put carries
          delta {book.atmPutDelta.toFixed(3)}.
        </p>
        <p className="mt-2">
          <strong className="text-fg">Rebalancing. </strong>
          Delta is not fixed. If the stock rises, call delta rises (and put delta moves
          toward zero), so a short-call hedge is too large and you buy some calls back.
          If the stock falls, you sell more calls. That adjustment is rebalancing. It
          has costs, and it has to be done more often when gamma is large — typically
          near the strike, with little time left. Drag the stock to see the new count.
        </p>
        <p className="mt-3 text-sm text-muted" data-testid="delta-hedge-readout">
          At S = {num(moved, 0)}: sell {num(nowHedge.callsToSell, 1)} ATM calls (delta{" "}
          {nowHedge.callDelta.toFixed(3)}) or buy {num(nowHedge.putsToBuy, 1)} ATM puts
          (delta {nowHedge.putDelta.toFixed(3)}). Versus ${num(book.spot, 0)} that is{" "}
          {signed(callAdjust, 1)} calls, or {signed(putAdjust, 1)} puts, to get back to
          a flat delta.
        </p>
        <label className="mt-3 block">
          <span className="mb-1 flex items-center justify-between text-sm">
            <span className="text-fg">Stock, for the hedge</span>
            <span className="font-serif text-fg tabular-nums">${num(moved, 0)}</span>
          </span>
          <input
            type="range"
            min={80}
            max={120}
            step={1}
            value={moved}
            aria-label="Stock for the delta hedge"
            onChange={(event) => setMoved(Number(event.target.value))}
            className="w-full"
          />
        </label>
        <p className="mt-2">
          <strong className="text-fg">When people look at it. </strong>
          When the job is to stay close to delta-neutral as the market moves, rather
          than to hold a fixed floor or cap until expiry. It is a process, not a one-time
          trade. The Delta page is where that delta itself is built.
        </p>
        <p className="mt-2 text-sm">
          <a className="text-brass underline" href={appHref("/delta")}>
            Open Delta →
          </a>
        </p>
      </Section>

      <Guide
        purpose={[
          "This page is a read-and-explore desk for common hedges around a stock you already hold: a protective put, a covered call, a collar, and a delta hedge. It is for teaching, not advice, and it has no cases.",
          "The gold P/L curve is the stock plus the options, minus today’s Black-76 premium. The dashed white line is the stock alone. A static hedge (put, covered call, collar) is held to expiry. A delta hedge is adjusted when delta changes.",
        ]}
        steps={[
          "Pick Protective put, Covered call, or Collar. The gold curve is that package’s profit or loss at expiry, per share. The dashed white line is a bare long stock.",
          "The horizontal axis is the stock at expiry. The vertical axis is dollars of P/L per share. The solid gold vertical line is the expiry price you chose. Zero is the dashed horizontal line.",
          "A white dashed vertical mark is the put strike. A gold dashed vertical mark is the call strike. Drag Stock at expiry to read the P/L at a point.",
          "Further down, the delta-hedge example uses the ATM call and put (K = F). Drag that stock slider to see how many one-share options offset 100 shares after a move, and how many you would trade to rebalance.",
        ]}
        terms={[
          BLACK76_TERM,
          {
            term: "Hedge",
            def: "A second position that offsets some of the risk of a position you already have. It changes the payoff shape. It is not a forecast and it is not free.",
          },
          {
            term: "Protective put",
            def: "Long the stock and long a put. At expiry the package is worth at least the put strike, after you have paid the put premium today.",
          },
          {
            term: "Covered call",
            def: "Long the stock and short a call. You take in the call premium, and at expiry the upside stops at the call strike.",
          },
          {
            term: "Collar",
            def: "Long the stock, long a lower-strike put, and short a higher-strike call. The net premium is P − C. At expiry the package lives between the two strikes.",
          },
          {
            term: "Delta hedge",
            def: "A running offset that uses spot delta so the net delta of shares plus options stays near zero. The count has to be adjusted as delta changes. This app’s ΔSc and ΔSp are the spot deltas e^{−qT}·N(d1) and e^{−qT}·[N(d1) − 1].",
          },
          {
            term: "Rebalancing",
            def: "Trading options (or shares) again when delta has moved, so the hedge is back to flat. Near the strike, with little time left, delta moves faster and this has to happen more often.",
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
        ]}
        afterDefinitions={<GreeksDeeperLink />}
        equations={PAGE_EQUATIONS.strategies}
      />
    </PageShell>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="mb-6 scroll-mt-[calc(4.75rem+env(safe-area-inset-top))]"
    >
      <h2 className="font-serif text-xl text-fg">{title}</h2>
      <div className="mt-2 text-sm text-muted">{children}</div>
    </section>
  );
}

function signed(value: number, digits = 2): string {
  const text = num(Math.abs(value), digits);
  if (value > 0) return `+${text}`;
  if (value < 0) return `−${text}`;
  return num(0, digits);
}

// payoffPoints does not include stockOnlyPnl — map it in the chart data.
function chartPoints(kind: StrategyId) {
  return payoffPoints(kind, book).map((row) => ({
    ...row,
    stockOnlyPnl: row.stock - book.spot,
  }));
}
