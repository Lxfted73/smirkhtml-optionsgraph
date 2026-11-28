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

| Level | Case ids | Held | Free, and the case range |
|---|---|---|---|
| 1 | 10k | spot 100, days 30, rate 4%, div 1.5% | vol 15–40 |
| 2 | 20k | days 30, rate 4%, div 1.5% | spot 70–150, vol 15–40 |
| 3 | 30k | rate 4%, div 1.5% | spot 70–150, days 10–120, vol 15–40 |
| 4 | 40k | div 1.5% | spot 50–180, days 10–160, rate 0–6, vol 12–45 |
| 5 | 50k | none | spot 40–200, days 10–180, rate 0–8, div 0–4, vol 10–50 |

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

| Page | File | Levers | Case range, from the generator | Refusal, in one line |
|---|---|---|---|---|
| Forward | `src/routes/index.tsx` | rate, div, days (spot is always held at 100) | Five levels, see "Forward levels" below | The forward is a financing identity. 400 and a 10% rate are not a quote. |
| Delta | `src/routes/delta.tsx` | days, ATM vol, slope | days 14–160, vol 15–45, slope −0.9–0 | This is an equity book. Downside is richer. A positive slope is a different market. |
| Smile | `src/routes/smile.tsx` | ATM vol, slope, convexity | vol 16–40, slope −0.85–−0.05, convexity 0–1.6 | An equity smirk. Not a smile that lifts the call wing, and not a wing so curved it is not a book. |
| Probe | `src/routes/probe.tsx` | strike, percent of forward | 80–120 while the case is on. Open stays 70–130 | You are reading around the forward, not a penny option. |

Delta, Smile, and Probe do not have the five Price levels. One case range is enough.

## Forward levels

A lever is a changeable input value in the page's equation: one variable of the formula. On Forward the equation is F = S·exp((r−q)T). Spot is held at 100 in every level. Difficulty rises by freeing more of the other levers and by widening their ranges. Case ids use the Price scheme (10k–50k). The ranges live in `FORWARD_CASE` in `src/lib/case-ranges.ts`, and `forwardCase` samples exactly those ranges.

| Level | Case ids | Held | Free, and the case range | Band (half-width) |
|---|---|---|---|---|
| 1 | 10k | spot 100, rate 4%, div 1.5% | days 7–90 | 0.03 |
| 2 | 20k | spot 100, div 1.5% | days 7–120, rate 0–4 | 0.05 |
| 3 | 30k | spot 100 | days 7–150, rate 0–6, div 0–2 | 0.07 |
| 4 | 40k | spot 100 | days 7–180, rate 0–8, div 0–3 | 0.09 |
| 5 | 50k | spot 100 | days 7–180, rate 0–8, div 0–4 | 0.12 |

Open travel stays: spot 20–400, days 1–365, rate 0–10, div 0–8.

## Done when

- Case on: a free slider cannot leave the case range, and the sentence under it says why.
- Case off: the old full travel is back, and values are not snapped.
- Every Price target in `priceCase` is still reachable with the clipped sliders.
- The other four pages use the same open-versus-case split, with the ranges in the table above.
- No new industries. Mill and stock stay the only Price stories.


## Hard levels: rare but plausible

Levels 4 and 5, on Price and Forward, draw their targets from the tails. Level 4 is at least 2 standard deviations from normal, level 5 at least 3. The travel ranges above do not change. The tail only decides where inside them the target is drawn. Levels 1 to 3 draw anywhere in range.

Normal, from `NORMAL` in `src/lib/case-ranges.ts`: rate 4% (sd 1 point), dividend yield 1.5% (sd 0.5 point), ATM vol 25% (sd 5 points). Spot and days are not statistical levers and are not tailed. Examples: a vol spike, a very high or very low rate, a big dividend or none.
