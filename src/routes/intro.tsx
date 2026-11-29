import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageShell, num, pct } from "@/components/desk-ui";
import { appHref } from "@/lib/app-href";
import { introSnapshot, payoffAtExpiry } from "@/lib/intro-examples";
import { PriceMoneynessLink } from "@/components/moneyness-link";
import { StrategiesLink } from "@/components/strategies-link";
import { STRATEGY_SECTIONS } from "@/lib/strategies";

export const Route = createFileRoute("/intro")({ component: IntroPage });

const L1 = 10000;
const ex = introSnapshot();

function IntroPage() {
  return (
    <PageShell
      kicker="A short tour"
      title="Intro"
      formula="Start here if options are new to you."
    >
      <p className="mb-6 text-base text-fg">
        This app is a desk for learning options, one idea at a time. An option is a contract
        that gives you the right, not the obligation, to buy or sell a stock at a set price
        by a set date. The pages below follow the same order a desk uses: first the forward,
        then the price, then how that price moves, then the vol that price implies.
      </p>
      <Section
        id="option"
        title="1. What an option is"
        tryLinks={[{ href: appHref("/price", `case=${L1}`), label: "Try it on Price" }]}
        deeper={
          <p>
            Take a call with strike {num(ex.strike)}. If the stock finishes at $110, the call
            payoff is {num(payoffAtExpiry(110, ex.strike, "call"))}. If it finishes at $90,
            the payoff is {num(payoffAtExpiry(90, ex.strike, "call"))}. The put is the
            mirror: it pays {num(payoffAtExpiry(90, ex.strike, "put"))} at $90 and{" "}
            {num(payoffAtExpiry(110, ex.strike, "put"))} at $110. Those payoffs are exact.
            What you pay for the option today is not; that is the next idea.
          </p>
        }
      >
        <p>
          A <strong>call</strong> is the right to buy. A <strong>put</strong> is the right to
          sell. The <strong>strike</strong> is the price written in the contract.{" "}
          <strong>Expiry</strong> is the last day the right is good. At expiry the contract
          is worth only its <strong>payoff</strong>: for a call, whatever the stock is above
          the strike, or zero if it finishes below; for a put, the other way around. That
          shape is the hockey stick. Drag the stock at expiry below to see it.
        </p>
        <p className="mt-3">
          A call is <strong>in the money</strong> when the stock is already above the strike,{" "}
          <strong>at the money</strong> when it sits at the strike, and{" "}
          <strong>out of the money</strong> when it is below. A put runs the other way. Price
          has the fuller definitions, including put-call parity.{" "}
          <PriceMoneynessLink />
        </p>
        <HockeyStick defaultStrike={100} />
      </Section>
      <Section
        id="forward"
        title="2. The forward"
        tryLinks={[{ href: appHref("/", `case=${L1}`), label: "Try it on Forward" }]}
        deeper={
          <p>
            With spot ${num(ex.spot, 0)}, a rate of {pct(ex.rate)}, a dividend yield of{" "}
            {pct(ex.dividend)}, and {ex.days} days to expiry, the forward is F = S·e
            <sup>(r−q)T</sup> = {num(ex.forward)}. The rate adds, because cash you spend
            today gives up interest. The dividend subtracts, because holding the stock would
            have paid you that income. Only the difference r − q matters.
          </p>
        }
      >
        <p>
          The <strong>forward</strong> is the price, agreed today, for delivery of the stock
          at expiry that leaves nobody a free profit. It is not a forecast of where the stock
          will go. It is today’s price, adjusted for the <strong>cost of carry</strong>: the
          interest you give up by paying now, minus the dividends you would have collected
          by holding the stock. A higher rate raises the forward. A higher dividend yield
          lowers it.
        </p>
      </Section>
      <Section
        id="price"
        title="3. Price"
        tryLinks={[{ href: appHref("/price", `case=${L1}`), label: "Try it on Price" }]}
        deeper={
          <p>
            The same {ex.days}-day at-the-money call (strike equal to the forward of{" "}
            {num(ex.forward)}), with {pct(ex.vol)} vol, is worth {num(ex.call)} today. The
            put is worth {num(ex.put)}. If the stock expires exactly at the strike, both
            payoffs are {num(0)}. So all of that price is time and vol value: you are paying
            for the chance of a move, not for a payoff that is already in hand.
          </p>
        }
      >
        <p>
          Today an option is usually worth more than its payoff would be if expiry were
          right now. That extra is <strong>time value</strong> and{" "}
          <strong>volatility</strong> (vol) value. Vol is how large a move the market is
          pricing, as an annualized percent. More time, or more vol, means more chance of a
          large move, so the option costs more. The desk prices this with the Black-76
          formula, which starts from the forward.
        </p>
      </Section>
      <Section
        id="delta"
        title="4. Delta"
        tryLinks={[{ href: appHref("/delta", `case=${L1}`), label: "Try it on Delta" }]}
        deeper={
          <p>
            For that same {ex.days}-day at-the-money call, the forward call delta is{" "}
            {ex.forwardCallDelta.toFixed(2)}. That is both a hedge — about{" "}
            {Math.round(ex.forwardCallDelta * 100)} shares per 100 calls — and a rough
            sense that the call has a bit under even odds of finishing in the money, because
            it sits at the forward.
          </p>
        }
      >
        <p>
          <strong>Delta</strong> says how much the option’s price moves when the forward
          moves a little. A call delta of 0.50 means the call gains about fifty cents if the
          forward rises one dollar. Traders also read delta as a rough probability that the
          option finishes in the money. Desks often name options by delta, such as a
          25-delta put, rather than by strike.
        </p>
      </Section>
      <Section
        id="smile-iv"
        title="5. Smile and implied vol"
        tryLinks={[
          { href: appHref("/iv", `case=${L1}`), label: "Try it on IV" },
          { href: appHref("/smile", `case=${L1}`), label: "Try it on Smile" },
        ]}
        deeper={
          <p>
            At {pct(ex.vol)} ATM vol, the {ex.days}-day at-the-money call’s model price is{" "}
            {num(ex.call)}. If the market showed that same price, the implied vol would be{" "}
            {pct(ex.vol)}, because that is the vol that makes the model equal the market.
            Over {ex.days} days a {pct(ex.vol)} annual vol is about {pct(ex.vol)} × √T ={" "}
            {ex.moveOverLifePct.toFixed(1)}% as a typical move. Off the money, at{" "}
            {INTRO_DOWN} of the forward, the teaching smile σ(k) = σATM + α·k + β·k² gives{" "}
            {ex.downVolPct.toFixed(1)}% vol, which is not the ATM vol. That difference is
            why IV and Smile are separate pages: one option’s vol, then the curve across
            strikes.
          </p>
        }
      >
        <p>
          <strong>Implied vol</strong> is the volatility that makes the pricing formula
          reproduce a market price. You do not observe it directly; it is the price, written
          in vol units. The IV page finds that number for one option. The Smile page is the
          next step: the market usually gives each strike its own vol. That curve of vol
          against strike is the <strong>smile</strong>. Its level, slope, and curvature are
          three dials. A longer time to expiry also matters, because a move of σ over a year
          shrinks to about σ√T over the option’s life, so the same price implies a lower vol
          when more days remain.
        </p>
      </Section>
      <Section
        id="how"
        title="6. How to use the app"
        tryLinks={[{ href: appHref("/iv", `case=${L1}&mode=type`), label: "Try Type mode on IV" }]}
        deeper={
          <p>
            Case numbers run 10000–19999 for L1 up to 50000–59999 for L5. The leading digit
            is the level; the rest is the seed, so the same number is the same case every
            time. On IV, Slide mode lets you sweep vol until the model meets the market.
            Type mode asks you to commit a guess first. At L1 and L2 the hint only says
            whether you are too low or too high, and by a little or a lot. From L3 up it
            tells you the exact miss.
          </p>
        }
      >
        <p>
          Each page can run a <strong>case</strong>: a target to match. Levels run L1 (10k)
          to L5 (50k). Higher levels tighten the match window, free more levers, and
          sometimes use unusual but plausible numbers. The shaded strip is the window. When
          your value sits inside it, a short pulse and a check mark tell you that you are{" "}
          <strong>inside</strong>. On the IV page you can <strong>Slide</strong> vol, or
          switch to <strong>Type</strong> and enter a guess so you have to estimate first.
        </p>
      </Section>
      <Section
        id="strategies"
        title="7. Strategies"
        tryLinks={[{ href: appHref("/strategies"), label: "Open Strategies" }]}
        deeper={
          <p>
            The Strategies page uses one illustrative book (spot $100, 30 days, 22% vol)
            and computes every premium and delta from Black-76. A static hedge is held to
            expiry. A delta hedge is adjusted when delta changes. None of it is a
            recommendation.
          </p>
        }
      >
        <p>
          Once the pieces are in place, you can put them next to a stock you already hold.
          A <strong>protective put</strong> buys a floor, a <strong>covered call</strong>{" "}
          sells a cap for a credit, a <strong>collar</strong> does both, and a{" "}
          <strong>delta hedge</strong> uses delta to offset shares and has to be adjusted
          as delta changes. That page is for reading and exploring, not a quiz.{" "}
          <StrategiesLink hash={STRATEGY_SECTIONS.hedge} />
        </p>
      </Section>
      <section
        id="definitions"
        className="mb-8 scroll-mt-[calc(4.75rem+env(safe-area-inset-top))] border-t border-line pt-5"
      >
        <h2 className="font-serif text-2xl text-fg">Definitions</h2>
        <p className="mt-3 text-base text-fg">
          Short reminders of the words used on this page. Each other page also has this list, plus
          the equations, at the bottom — tap Stuck? or the ? button to jump there.
        </p>
        <dl className="mt-4 space-y-3">
          <div>
            <dt className="text-sm text-fg">Call and put</dt>
            <dd className="text-sm text-muted">A call is the right to buy at the strike. A put is the right to sell at the strike.</dd>
          </div>
          <div>
            <dt className="text-sm text-fg">Strike and expiry</dt>
            <dd className="text-sm text-muted">The strike is the price written in the contract. Expiry is the last day the right is good.</dd>
          </div>
          <div>
            <dt className="text-sm text-fg">Forward</dt>
            <dd className="text-sm text-muted">The price, agreed today, for delivery of the stock at expiry that leaves nobody a free profit. It is spot adjusted for the rate minus the dividend yield.</dd>
          </div>
          <div>
            <dt className="text-sm text-fg">Implied vol</dt>
            <dd className="text-sm text-muted">The volatility that makes the pricing formula reproduce a market price. It is the price, written in vol units.</dd>
          </div>
          <div>
            <dt className="text-sm text-fg">Smile</dt>
            <dd className="text-sm text-muted">The curve of implied vol against strike. Its level, slope, and curvature are three dials.</dd>
          </div>
          <div>
            <dt className="text-sm text-fg">Delta</dt>
            <dd className="text-sm text-muted">How much the option’s price moves when the forward moves a little, and a rough probability of finishing in the money. Desks often name strikes by delta, such as a 25-delta put.</dd>
          </div>
          <div>
            <dt className="text-sm text-fg">Inside</dt>
            <dd className="text-sm text-muted">Your value sits in the case’s match window. A short pulse and a check mark play when you first land there.</dd>
          </div>
        </dl>
      </section>
    </PageShell>
  );
}

const INTRO_DOWN = "90%";

function Section({
  id,
  title,
  children,
  deeper,
  tryLinks,
}: {
  id: string;
  title: string;
  children: ReactNode;
  deeper: ReactNode;
  tryLinks: { href: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <section id={id} className="mb-8 border-t border-line pt-5">
      <h2 className="font-serif text-2xl text-fg">{title}</h2>
      <div className="mt-3 space-y-3 text-base text-fg">{children}</div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="min-h-11 rounded-full border border-line bg-raised px-4 text-sm text-fg"
        >
          {open ? "Show less" : "Go deeper"}
        </button>
        {tryLinks.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="inline-flex min-h-11 items-center rounded-full border border-brass bg-raised px-4 text-sm text-brass"
          >
            {link.label}
          </a>
        ))}
      </div>
      {open ? (
        <div className="mt-4 rounded-card border border-line bg-surface p-4 text-base text-fg">
          {deeper}
        </div>
      ) : null}
    </section>
  );
}

function HockeyStick({ defaultStrike }: { defaultStrike: number }) {
  const [spot, setSpot] = useState(110);
  const [strike, setStrike] = useState(defaultStrike);
  const call = payoffAtExpiry(spot, strike, "call");
  const put = payoffAtExpiry(spot, strike, "put");
  const minX = 60;
  const maxX = 140;
  const maxY = 40;
  const x = (s: number) => ((s - minX) / (maxX - minX)) * 300 + 8;
  const y = (pay: number) => 80 - (pay / maxY) * 68;
  const callPath = `M ${x(minX)} ${y(payoffAtExpiry(minX, strike, "call"))} ` +
    Array.from({ length: 41 }, (_, i) => {
      const s = minX + i * 2;
      return `L ${x(s)} ${y(payoffAtExpiry(s, strike, "call"))}`;
    }).join(" ");
  const putPath = `M ${x(minX)} ${y(payoffAtExpiry(minX, strike, "put"))} ` +
    Array.from({ length: 41 }, (_, i) => {
      const s = minX + i * 2;
      return `L ${x(s)} ${y(payoffAtExpiry(s, strike, "put"))}`;
    }).join(" ");
  return (
    <div className="mt-4">
      <svg viewBox="0 0 316 100" className="h-36 w-full" role="img" aria-label="Call and put payoffs at expiry">
        <line x1="8" y1="80" x2="308" y2="80" stroke="var(--color-line)" />
        <line x1={x(strike)} y1="12" x2={x(strike)} y2="80" stroke="var(--color-muted)" strokeDasharray="3 3" />
        <path d={putPath} fill="none" stroke="var(--color-put)" strokeWidth="2" />
        <path d={callPath} fill="none" stroke="var(--color-brass)" strokeWidth="2" />
        <circle cx={x(spot)} cy={y(call)} r="3.5" fill="var(--color-brass)" />
        <circle cx={x(spot)} cy={y(put)} r="3.5" fill="var(--color-put)" />
      </svg>
      <p className="mt-1 text-sm text-muted">
        Gold is the call payoff, white is the put. The dashed line is the strike. At stock{" "}
        ${num(spot, 0)}, call {num(call, 0)}, put {num(put, 0)}.
      </p>
      <label className="mt-3 block text-sm text-fg">
        Stock at expiry ${num(spot, 0)}
        <input
          type="range"
          min={minX}
          max={maxX}
          step={1}
          value={spot}
          aria-label="Stock at expiry"
          onChange={(event) => setSpot(Number(event.target.value))}
          className="mt-1 block w-full"
        />
      </label>
      <label className="mt-3 block text-sm text-fg">
        Strike ${num(strike, 0)}
        <input
          type="range"
          min={80}
          max={120}
          step={1}
          value={strike}
          aria-label="Strike"
          onChange={(event) => setStrike(Number(event.target.value))}
          className="mt-1 block w-full"
        />
      </label>
    </div>
  );
}
