import { useEffect, useRef } from "react";
import { appHref } from "@/lib/app-href";
import {
  ATM_DELTA_NOT_CHANCE_TITLE,
  BLACK76_ONE_LINER,
  atmForwardDeltaNote,
  dissectD1,
} from "@/lib/d1-notes";
import { jumpToSection } from "@/lib/help-jump";
import { HideBar } from "@/components/desk-ui";

function pct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

function num(value: number, digits = 2): string {
  return value.toFixed(digits);
}

export { BLACK76_ONE_LINER };

/** In-app link to the Greeks page's Deeper notes. Used from Price, Delta, IV, and Smile. */
export function GreeksDeeperLink({
  hash = "deeper-notes",
  label = "Go deeper on Greeks →",
  inline = false,
}: {
  hash?: string;
  label?: string;
  inline?: boolean;
}) {
  const link = (
    <a
      className="text-brass underline decoration-brass/40 underline-offset-2"
      href={appHref("/greeks") + "#" + hash}
      data-testid={inline ? "greeks-deeper-link-inline" : undefined}
    >
      {label}
    </a>
  );
  if (inline) return link;
  return (
    <p className="mt-3 text-sm text-muted" data-testid="greeks-deeper-link">
      {link}
    </p>
  );
}

export const BLACK76_DEF_ID = "def-black-76";

export const BLACK76_TERM = {
  term: "Black-76",
  def: BLACK76_ONE_LINER,
  id: BLACK76_DEF_ID,
} as const;

/**
 * Collapsible walk-through on Greeks, after the equations. Uses the same live
 * F, K, σ and T as the readout panel. Opens when the URL hash is #deeper-notes.
 */
export function DeeperNotes({
  forward,
  strike,
  vol,
  time,
  spot,
  rate,
  dividend,
}: {
  forward: number;
  strike: number;
  vol: number;
  time: number;
  spot: number;
  rate: number;
  dividend: number;
}) {
  const parts = dissectD1(forward, strike, vol, time);
  const atm = atmForwardDeltaNote(forward, vol, time, { spot, rate, dividend });
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function openFromHash() {
      const hash = window.location.hash.slice(1);
      if (hash !== "deeper-notes" && hash !== "deeper-notes-atm") return;
      const el = detailsRef.current;
      if (el) el.open = true;
      requestAnimationFrame(() => jumpToSection(hash, "auto"));
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  const days = time * 365;
  return (
    <details
      ref={detailsRef}
      id="deeper-notes"
      data-testid="deeper-notes"
      className="group mt-8 border-t border-line pt-5 scroll-mt-[calc(4.75rem+env(safe-area-inset-top))]"
    >
      <summary className="min-h-11 cursor-pointer font-serif text-xl text-fg">Deeper notes</summary>

      <h3 className="mt-5 text-xs tracking-[0.16em] text-brass uppercase">Dissecting d1</h3>
      <p className="mt-2 text-sm text-fg">
        The formula is d1 = [ln(F/K) + ½σ²T] / (σ√T). The pieces on this strike, the same ones in
        the panel above, are:
      </p>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-fg">
        <li>
          ln(F/K) = {num(parts.logFk, 4)}. That is how far the strike sits from the forward, in log
          terms. Zero is at the money. Positive means the call is in the money (F above K).
        </li>
        <li>
          ½σ²T = {num(parts.halfVar, 4)}. A small drift term from the variance over the life of the
          option.
        </li>
        <li>
          σ√T = {num(parts.volLife, 4)}. A move of σ over a year shrinks to about σ√T over{" "}
          {num(days, 0)} days. Dividing by this converts the gap into standard deviations.
        </li>
      </ul>
      <p className="mt-2 text-sm text-fg">
        So d1 = ({num(parts.logFk, 4)} + {num(parts.halfVar, 4)}) / {num(parts.volLife, 4)} ={" "}
        {num(parts.d1, 3)}, and N(d1) = {num(parts.nd1, 3)}. On this quote, F is {num(forward)}, K
        is {num(strike)}, σ is {pct(vol)}, and T is {num(time, 3)} years ({num(days, 0)} days).
      </p>

      <h3 className="mt-5 text-xs tracking-[0.16em] text-brass uppercase">
        Why N(d1) is not the same as the chance of finishing in the money
      </h3>
      <p className="mt-2 text-sm text-fg">
        N(d1) is the forward call delta: how much the call price moves for a $1 move in the forward,
        per share, and the weight on F in the Black-76 call. N(d2) is the risk-neutral probability
        the call finishes in the money — the chance you exercise and pay K. They differ because d2 =
        d1 − σ√T. A call that finishes only just in the money is worth little; one that finishes
        deep is worth a lot. Delta weights those outcomes, so it sits a little above the raw chance
        of finishing above the strike. Here N(d1) = {num(parts.nd1, 3)} and N(d2) ={" "}
        {num(parts.nd2, 3)}, and σ√T = {num(parts.volLife, 4)}. The Greeks row labeled Delta is the
        spot delta, which is N(d1) times exp(−qT).
      </p>

      <h3
        id="deeper-notes-atm"
        data-testid="deeper-notes-atm"
        className="mt-5 scroll-mt-[calc(4.75rem+env(safe-area-inset-top))] text-xs tracking-[0.16em] text-brass uppercase"
      >
        {ATM_DELTA_NOT_CHANCE_TITLE}
      </h3>
      <p className="mt-2 text-sm text-fg">
        At K = F, ln(F/K) is zero, so d1 = ½σ√T = {num(atm.atForward.halfVolLife, 4)}, which is
        positive, and N(d1) = {num(atm.atForward.nd1, 3)} — a little above 0.50. That is the forward
        call delta, not a 51% chance the call finishes in the money. d2 = −½σ√T ={" "}
        {num(atm.atForward.d2, 4)}, so N(d2) = {num(atm.atForward.nd2, 3)}, a little below 0.50. The
        two differ by σ√T = {num(atm.atForward.volLife, 4)}, and that gap grows as vol or time
        grows. On this quote, σ is {pct(vol)} and T is {num(time, 3)} years.
      </p>
      <p className="mt-2 text-sm text-fg">
        Rates and dividends do not change that picture as long as ATM means K = F, because F already
        includes them. They matter if ATM is taken to mean K = S. Then F = S exp((r−q)T) shifts the
        moneyness: here S is {num(spot)}, F is {num(forward)}, and at K = S, N(d1) ={" "}
        {num(atm.atSpot ? atm.atSpot.nd1 : 0, 3)} and N(d2) ={" "}
        {num(atm.atSpot ? atm.atSpot.nd2 : 0, 3)}. The app’s spot delta is also a little different:
        it is N(d1) times exp(−qT). At K = F that is {num(atm.atForward.spotDelta, 3)}, since
        exp(−qT) = {num(atm.atForward.discountQ, 4)}.
      </p>

      <h3 className="mt-5 text-xs tracking-[0.16em] text-brass uppercase">
        Black-Scholes and Black-76
      </h3>
      <p className="mt-2 text-sm text-fg">
        {BLACK76_ONE_LINER} The usual Black–Scholes call, with a dividend yield, is C = S exp(−qT)
        N(d1) − K exp(−rT) N(d2), with d1 = [ln(S/K) + (r − q + ½σ²)T] / (σ√T). Black-76 writes the
        same price as C = exp(−rT)[F N(d1) − K N(d2)], and F = S exp((r−q)T). The two agree;
        Black-76 just packs r and q into the forward.
      </p>
      <div className="mt-3 space-y-2 rounded-card border border-line bg-surface p-3">
        <p className="font-serif text-lg text-fg">
          C = S·exp(−qT)·N(d1) − K·exp(−rT)·N(d2)
          <span className="ml-2 font-sans text-xs text-muted">Black–Scholes call</span>
        </p>
        <p className="font-serif text-lg text-fg">
          d1 = [ln(S/K) + (r − q + ½σ²)T] / (σ√T)
          <span className="ml-2 font-sans text-xs text-muted">Black–Scholes d1</span>
        </p>
        <p className="font-serif text-lg text-fg">
          C = exp(−rT)·[F·N(d1) − K·N(d2)]
          <span className="ml-2 font-sans text-xs text-muted">Black-76 call</span>
        </p>
        <p className="font-serif text-lg text-fg">
          F = S·exp((r−q)T)
          <span className="ml-2 font-sans text-xs text-muted">Forward</span>
        </p>
      </div>
      <HideBar label="Hide deeper notes" testId="deeper-notes" />
    </details>
  );
}
