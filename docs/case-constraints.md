# Case constraints

Hand this to the next agent. Implement Price first. Then copy the shape onto Forward, Delta, Smile, and Probe. Do not invent a second rule.

## The idea

A case is a quote someone would actually show a manager. The sliders exist so the student can find that quote. They are not a sandbox for impossible numbers.

"We don't want volatility" is the wrong sentence. The desk is refusing two bad quotes:

- too quiet, which pretends the market is asleep
- too wild, which is a crisis month and a different case

The same shape applies to every lever. Too low and too high are both outside the story. The story says which.

## Two travels

Every lever has two ranges.

- **Open.** The case is off. Full travel, current slider mins and maxes. Nothing snaps back. This is for looking around.
- **Case.** The case is on. Travel shrinks to the range the case generator already samples. A target outside the slider is a bug.

When the case turns on, if a free lever is outside the case range, move it to the nearest edge. Held levers stay pinned to the case constant. When the case turns off, restore open travel and do not snap.

Say the reason under the lever in one or two sentences. A clipped slider with no sentence is not done.

## Price, all five levels

These bounds are already what `priceCase` in `src/lib/cases.ts` samples. Do not widen or narrow them. The story has to match the numbers.

| Level | Case ids | Held                                 | Free, and the case range                               |
| ----- | -------- | ------------------------------------ | ------------------------------------------------------ |
| 1     | 10k      | spot 100, days 30, rate 4%, div 1.5% | vol 15–40                                              |
| 2     | 20k      | days 30, rate 4%, div 1.5%           | spot 70–150, vol 15–40                                 |
| 3     | 30k      | rate 4%, div 1.5%                    | spot 70–150, days 10–120, vol 15–40                    |
| 4     | 40k      | div 1.5%                             | spot 50–180, days 10–160, rate 0–6, vol 12–45          |
| 5     | 50k      | none                                 | spot 40–200, days 10–180, rate 0–8, div 0–4, vol 10–50 |

Open travel stays what the sliders use now: spot 20–400, vol 5–80, days 1–365, rate 0–10, div 0–8.

### What the story is allowed to say

Feed mill is the concrete story. Stock is the same lesson with a share instead of corn. Short is a few sentences. Full is the longer one. Both already live in `src/lib/price-stories.ts`.

Add one refusal sentence per free lever, in that voice. Examples, not extra industries:

- Vol, levels 1–3: "15% pretends corn barely moves. 40% is a drought or a war. This case is a normal month, so the fee is priced between those."
- Spot, level 2: "The mill can see the cash market. Corn is not 20 and it is not 400. The quote stays between 70 and 150."
- Days, level 3: "The feed was not promised for tomorrow and not for a year. The call covers the weeks the mill is actually uncovered, 10 to 120 days."
- Rate, level 4: "Borrowing is a normal rate, not 10%. This quote stays between 0 and 6."
- Level 5: nothing is held, but the book still has to be one a manager would look at. Use the level-5 ranges above, and say that.

Held levers keep the reason they are held. Do not also pretend the student can wander them.

### Do not teach the wrong move

On Price the strike is redrawn at the forward. Dragging spot is the price of a new at-the-money call on a more expensive thing. It is not an old call going in the money after the mill already bought it. The full story already says this. The new range sentences must not contradict it.

On an at-the-money call, the rate lifts the forward and the discount pulls the fee back. Those cancel. Do not write that a higher rate makes this fee larger.

## Copy this shape onto the other pages

Do not paste the mill onto Delta or Smile. Each page gets its own one-sentence reason, the same two travels, and bounds that match the case generator already in `src/lib/cases.ts`.

| Page    | File                   | Levers                                       | Case range, from the generator                 | Refusal, in one line                                                                              |
| ------- | ---------------------- | -------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Forward | `src/routes/index.tsx` | rate, div, days (spot is always held at 100) | Five levels, see "Forward levels" below        | The forward is a financing identity. 400 and a 10% rate are not a quote.                          |
| Delta   | `src/routes/delta.tsx` | days, ATM vol, slope                         | days 14–160, vol 15–45, slope −0.9–0           | This is an equity book. Downside is richer. A positive slope is a different market.               |
| Smile   | `src/routes/smile.tsx` | ATM vol, slope, convexity                    | vol 16–40, slope −0.85–−0.05, convexity 0–1.6  | An equity smirk. Not a smile that lifts the call wing, and not a wing so curved it is not a book. |
| Probe   | `src/routes/probe.tsx` | strike, percent of forward                   | 80–120 while the case is on. Open stays 70–130 | You are reading around the forward, not a penny option.                                           |

Delta, Smile, and Probe do not have the five Price levels. One case range is enough.

## Forward levels

A lever is a changeable input value in the page's equation: one variable of the formula. On Forward the equation is F = S·exp((r−q)T). Spot is held at 100 in every level. Difficulty rises by freeing more of the other levers, widening their ranges, tightening the match band, and (at levels 4 and 5) using finer rate and dividend steps. Case ids use the Price scheme (10k–50k). The ranges live in `FORWARD_CASE` in `src/lib/case-ranges.ts`, and `forwardCase` samples exactly those ranges.

| Level | Case ids | Held                        | Free, and the case range      | Band ± $ | Rate/div step |
| ----- | -------- | --------------------------- | ----------------------------- | -------- | ------------- |
| 1     | 10k      | spot 100, rate 4%, div 1.5% | days 7–90                     | 0.25     | 0.1 (held)    |
| 2     | 20k      | spot 100, div 1.5%          | days 7–120, rate 0–4          | 0.12     | 0.1           |
| 3     | 30k      | spot 100                    | days 7–150, rate 0–6, div 0–2 | 0.05     | 0.1           |
| 4     | 40k      | spot 100                    | days 7–180, rate 0–8, div 0–3 | 0.02     | 0.01          |
| 5     | 50k      | spot 100                    | days 7–180, rate 0–8, div 0–4 | 0.01     | 0.01          |

The band tightens as the level rises, so a harder case needs a closer match and more precise lever work. Days always step by 1. At levels 4 and 5 a 0.1-point rate or dividend move usually overshoots the band, so the sliders step by 0.01. The plus and minus buttons and the typed value (tap the number) land on that step; dragging the slider alone is too coarse on a phone.

Open travel stays: spot 20–400, days 1–365, rate 0–10, div 0–8.

## Done when

- Case on: a free slider cannot leave the case range, and the sentence under it says why.
- Case off: the old full travel is back, and values are not snapped.
- Every Price target in `priceCase` is still reachable with the clipped sliders.
- The other four pages use the same open-versus-case split, with the ranges in the table above.
- No new industries. Mill and stock stay the only Price stories.

## Case numbers

A case number is five digits, 10000 to 59999. **The leading digit is the level.**

| Case numbers | Level | Label |
| ------------ | ----- | ----- |
| 10000–19999  | L1    | 10k   |
| 20000–29999  | L2    | 20k   |
| 30000–39999  | L3    | 30k   |
| 40000–49999  | L4    | 40k   |
| 50000–59999  | L5    | 50k   |

The last four digits are the seed. The same number always gives the same case. Picking a level rolls a number in its band. Typing a number sets the level. `?case=30421` in the address bar does the same, on Price, Forward, Delta and Smile. Code: `src/lib/case-number.ts`. Probe has no case number.

## Level tables (case on; "held" means fixed at the held value)

Held values: Price spot 100, days 30, rate 4%, dividend 1.5%. Forward spot 100, rate 4%, dividend 1.5%. Delta days 30, vol 22%, slope −0.45. Smile vol 22%, slope −0.45, convexity 0.35, days 30. Delta and Smile also use spot 100, rate 4%, dividend 1.5%, which are not on those pages.

**Price** (ATM call; band = max(share × target, floor) dollars)

| Level | Spot   | Days   | Rate % | Div % | Vol % | Band              |
| ----- | ------ | ------ | ------ | ----- | ----- | ----------------- |
| 1     | held   | held   | held   | held  | 15–40 | 6.5%, floor 0.26  |
| 2     | 70–150 | held   | held   | held  | 15–40 | 5.5%, floor 0.235 |
| 3     | 70–150 | 10–120 | held   | held  | 15–40 | 5%, floor 0.22    |
| 4     | 50–180 | 10–160 | 0–6    | held  | 12–45 | 4.5%, floor 0.20  |
| 5     | 40–200 | 10–180 | 0–8    | 0–4   | 10–50 | 4%, floor 0.20    |

L1 and L2 Price bands were tightened (share from 10% to 6.5% and 6% to 5.5%; floor from 0.35 to 0.26 and 0.25 to 0.235). L2 can only tighten a little and still stay wider than L3 (5%, floor 0.22). When a case loads, free levers start at a seeded position that is outside the match band, so you do not begin already inside. The Forward page also has named teaching presets (Utility short, Growth tech, and others). Picking one turns Case off and loads those lever values. They are not case numbers.

**Forward** (forward price, dollars; band tightens with the level)

| Level | Spot | Days  | Rate % | Div % | Band ± $ | Rate/div step |
| ----- | ---- | ----- | ------ | ----- | -------- | ------------- |
| 1     | held | 7–90  | held   | held  | 0.25     | 0.1 (held)    |
| 2     | held | 7–120 | 0–4    | held  | 0.12     | 0.1           |
| 3     | held | 7–150 | 0–6    | 0–2   | 0.05     | 0.1           |
| 4     | held | 7–180 | 0–8    | 0–3   | 0.02     | 0.01          |
| 5     | held | 7–180 | 0–8    | 0–4   | 0.01     | 0.01          |

**Delta** (25-delta put strike ÷ forward; band ± ratio)

| Level | Days   | ATM vol % | α (slope)     | Band ± |
| ----- | ------ | --------- | ----------- | ------ |
| 1     | held   | 15–40     | held        | 0.020  |
| 2     | 14–90  | 15–40     | held        | 0.015  |
| 3     | 14–120 | 15–40     | −0.9 to 0   | 0.012  |
| 4     | 10–160 | 12–45     | −1.0 to 0.1 | 0.010  |
| 5     | 7–180  | 10–50     | −1.1 to 0.2 | 0.008  |

**Smile** (reads at the page's days; band ± in vol, 0.005 is half a vol point)

| Level | ATM vol % | α (slope)        | β (curvature) | Days  | Reads asked            | Band ± |
| ----- | --------- | -------------- | ----------- | ----- | ---------------------- | ------ |
| 1     | 16–40     | held           | held        | held  | ATM                    | 0.008  |
| 2     | 16–40     | −0.85 to −0.05 | held        | held  | ATM, 90% skew          | 0.007  |
| 3     | 16–40     | −0.85 to −0.05 | 0–1.6       | held  | ATM, 90% skew, 25Δ gap | 0.006  |
| 4     | 12–45     | −1.0 to 0.1    | 0–3         | 7–120 | all three              | 0.005  |
| 5     | 10–50     | −1.1 to 0.2    | 0–4         | 7–180 | all three              | 0.004  |

Probe: one lever, strike as a percent of the forward, 80–120 with the case on, 70–130 off. No levels, no case number.

## Hard levels: rare but plausible

Levels 4 and 5 draw their tail levers **2 to 3 standard deviations** (L4) and **3 to 4 standard deviations** (L5) from normal, one-sided or two-sided, whichever side the range allows. The travel ranges above do not change. The tail only decides where inside them the target is drawn. Levels 1 to 3 draw anywhere in range.

Normal, from `NORMAL` in `src/lib/case-ranges.ts`: vol 25% (sd 5 points), rate 4% (sd 1), dividend yield 1.5% (sd 0.5), slope −0.45 (sd 0.15), convexity 0.4 (sd 0.3). Spot and days are not statistical levers and are not tailed. Examples: a vol spike, a very high or very low rate, a big dividend or none, a steep put skew.

Which levers are tailed: Price rate, vol (L4) and rate, dividend, vol (L5). Forward rate and dividend. Delta vol and slope. Smile vol, slope and convexity.

**Implied vol** (call price in dollars; one option per case; only vol is a solve lever; spot 100, rate 4%, dividend 1.5% are held. Days are held at 30 on L1–L2 and drawn, seeded, from the Delta day ranges on L3–L5. Each case quotes a single strike, always ATM on L1–L2 and one draw from the strike pool on L3–L5. Market prices are printed from a hidden true vol / smile. Seed offset 5; days and the strike use forked seeds so the smile draws stay put. Multi-strike curve work lives on the Smile page.)

| Level | Days    | Vol % | Strike (% of F)             | Band ± $ | Hidden smile                          |
| ----- | ------- | ----- | --------------------------- | -------- | ------------------------------------- |
| 1     | held 30 | 15–40 | 100                         | 0.15     | Flat (ATM only)                       |
| 2     | held 30 | 15–40 | 100                         | 0.10     | Flat (ATM only)                       |
| 3     | 14–120  | 15–40 | one of 90, 100, 110         | 0.06     | Mild slope and convexity              |
| 4     | 10–160  | 12–45 | one of 90, 95, 100, 105, 110 | 0.04     | 2σ tails on ATM vol, slope, convexity |
| 5     | 7–180   | 10–50 | one of 90, 95, 100, 105, 110 | 0.025    | 3σ tails on ATM vol, slope, convexity |
