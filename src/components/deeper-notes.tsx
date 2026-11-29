import { useEffect, useRef } from "react";
import { appHref } from "@/lib/app-href";
import { BLACK76_ONE_LINER, dissectD1 } from "@/lib/d1-notes";
import { jumpToSection } from "@/lib/help-jump";

function pct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

function num(value: number, digits = 2): string {
  return value.toFixed(digits);
}

export { BLACK76_ONE_LINER };

/** In-app link to Probe's Deeper notes. Used from Price, Delta, IV, and Smile. */
export function ProbeDeeperLink() {
  return (
    <p className="mt-3 text-sm text-muted" data-testid="probe-deeper-link">
      <a className="text-brass underline decoration-brass/40 underline-offset-2" href={appHref("/probe") + "#deeper-notes"}>
        Go deeper on Probe →
      </a>
    </p>
  );
}

export const BLACK76_TERM = {
  term: "Black-76",
  def: BLACK76_ONE_LINER,
} as const;

/**
 * Collapsible walk-through on Probe, after the equations. Uses the same live
 * F, K, σ and T as the readout panel. Opens when the URL hash is #deeper-notes.
 */
export function DeeperNotes({
  forward,
  strike,
  vol,
  time,
}: {
  forward: number;
  strike: number;
  vol: number;
  time: number;
}) {
  const parts = dissectD1(forward, strike, vol, time);
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function openFromHash() {
      if (window.location.hash !== "#deeper-notes") return;
      const el = detailsRef.current;
      if (el) el.open = true;
      requestAnimationFrame(() => jumpToSection("deeper-notes", "auto"));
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
          σ√T = {num(parts.volLife, 4)}. A move of σ over a year shrinks to about σ√T over {num(days, 0)}{" "}
          days. Dividing by this converts the gap into standard deviations.
        </li>
      </ul>
      <p className="mt-2 text-sm text-fg">
        So d1 = ({num(parts.logFk, 4)} + {num(parts.halfVar, 4)}) / {num(parts.volLife, 4)} ={" "}
        {num(parts.d1, 3)}, and N(d1) = {num(parts.nd1, 3)}. On this quote, F is {num(forward)}, K is{" "}
        {num(strike)}, σ is {pct(vol)}, and T is {num(time, 3)} years ({num(days, 0)} days).
      </p>

      <h3 className="mt-5 text-xs tracking-[0.16em] text-brass uppercase">Why N(d1) is not the same as the chance of finishing in the money</h3>
      <p className="mt-2 text-sm text-fg">
        N(d1) is the forward call delta: how much the call price moves for a $1 move in the forward,
        per share, and the weight on F in the Black-76 call. N(d2) is the risk-neutral probability
        the call finishes in the money — the chance you exercise and pay K. They differ because d2 =
        d1 − σ√T. A call that finishes only just in the money is worth little; one that finishes
        deep is worth a lot. Delta weights those outcomes, so it sits a little above the raw chance
        of finishing above the strike. Here N(d1) = {num(parts.nd1, 3)} and N(d2) = {num(parts.nd2, 3)},
        and σ√T = {num(parts.volLife, 4)}. The Probe row labeled Delta is the spot delta, which is
        N(d1) times exp(−qT).
      </p>

      <h3 className="mt-5 text-xs tracking-[0.16em] text-brass uppercase">Black-Scholes and Black-76</h3>
      <p className="mt-2 text-sm text-fg">
        {BLACK76_ONE_LINER} The usual Black–Scholes call, with a dividend yield, is C = S
        exp(−qT) N(d1) − K exp(−rT) N(d2), with d1 = [ln(S/K) + (r − q + ½σ²)T] / (σ√T).
        Black-76 writes the same price as C = exp(−rT)[F N(d1) − K N(d2)], and F = S
        exp((r−q)T). The two agree; Black-76 just packs r and q into the forward.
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
    </details>
  );
}
