# Template: mine real cases from market option data

Hand this to a person or an agent who will collect real option-market situations for the options-teaching app (smirkhtml-optionsgraph). A real case is an actual observation, written in the app's units, checked, and given a level and a case number.

**Status, stated plainly.** The app regenerates every case from its number, so it has no way yet to load a real case. This template makes files in the format the app will need (`smirk-cases/1`), checked by the same code the app uses. Importing them needs one more step (a lookup table the app consults before its generator). UNCONFIRMED until built. Until then the files are a reviewed library.

**The rule that overrides everything: no invented values.** Every number must come from a source you can cite. If you cannot find it, leave the case out. Do not interpolate a missing quote, do not round a price to look cleaner, do not "fix" a number that fails a check. A case that fails a check is a finding, not an error to patch.

## 1. Pages and what to capture

Four pages take cases. Probe has no case number and is not covered.

| Page | What the player matches | App inputs you must supply |
| --- | --- | --- |
| Forward | Forward price F | `spot` (always 100, see §4), `days`, `ratePct`, `divPct` |
| Price | At-the-money call price | `spot`, `days`, `ratePct`, `divPct`, `atmPct` |
| Delta | 25-delta put strike ÷ forward | `days`, `atmPct`, `slope` (spot 100, rate 4%, div 1.5% are fixed in the app) |
| Smile | ATM vol, 90% skew, 25Δ gap | `atmPct`, `slope`, `convexity`, `days` |

Capture, for every case, the raw observation first, then derive the app inputs:

| Field | What to record | Source to cite |
| --- | --- | --- |
| ticker | Underlying symbol (for an index, the index) | the quote page |
| asOf | ISO 8601 date **and time with zone**, when the quotes were observed | the quote page |
| spot | Last or mid price of the underlying at `asOf` | quote page |
| strike | Strike of each option you use | option chain |
| side | `call` or `put` | option chain |
| bid, ask | Both, at `asOf`. The app uses the mid, (bid + ask) / 2 | option chain |
| days | Calendar days from `asOf` to expiry (expiry date minus `asOf` date, using the exchange's expiry date) | option chain |
| ratePct | Risk-free rate for that expiry, in percent per year, continuously compounded | Treasury, see below |
| divPct | Dividend yield, percent per year, continuous | see below |
| ivPct | The quote's implied vol, if the source gives one (audit only) | option chain |
| sourceUrls | Every page you read, as full http(s) URLs | you |
| fields | For each of spot, strike, bid, ask, ratePct, divPct: where it came from | you |

**Rate.** Use the U.S. Treasury Daily Par Yield Curve Rates for the date (home.treasury.gov, Resource Center, Data and Charts Center, Interest Rates; FRED mirrors them as series such as DGS1MO, DGS3MO, DGS6MO). Take the tenor nearest `days`, interpolate linearly between the two surrounding tenors, and convert to a continuously compounded rate: `r = 2 · ln(1 + y/2)` for a par yield `y` quoted on a bond-equivalent (semiannual) basis. Write the tenors and the formula in `fields.ratePct`.

**Dividend yield.** Best: the yield implied by put-call parity on the same expiry. At one near-the-money strike take the call and put mids, get the forward from `C − P = DF·(F − K)`, that is `F = K + (C − P)/DF`, then `q = r − ln(F/S)/T`. Average it over the three strikes nearest the money. Second best: the sum of dividends the company has declared for the period (cite the company's announcement), divided by spot. Say which one in `fields.divPct`. An index's yield is not a single company's. If you cannot support either, drop the case.

**Option data.** Any source whose terms let you keep the numbers: a broker chain page, the exchange's delayed quotes, a vendor you license. Do not scrape against a site's terms. Record the source in `sourceUrls`. Quotes must be simultaneous: spot and option bid/ask within the same minute.

**Implied vol, slope, convexity.** Build these from a chain, not from one strike. For one expiry, take out-of-the-money options only (puts below the forward, calls above), invert Black-76 to get each strike's vol from its mid, then fit `σ(k) = σATM + α·k + β·k²` by least squares in `k = ln(K/F)` over strikes with 0.80 ≤ K/F ≤ 1.20 and at least five strikes. `atmPct` is the fitted σATM in percent. Keep the fit's R² and the strike count in `fields`. Reject a chain with R² below 0.9 or fewer than five strikes.

## 2. Which page a real observation can feed

- **Forward:** needs only `S`, `days`, `r`, `q`. Use the *implied* `r`/`q` you derived in §1.
- **Price:** needs `atmPct`, so it needs the fitted σATM. The app's target is the model's ATM call at those inputs, not the market's quote. The market quote is your audit.
- **Delta:** needs `days`, `atmPct`, `slope`. The app prices at spot 100, rate 4%, dividend 1.5%, so rate and dividend you record are for audit only.
- **Smile:** needs `atmPct`, `slope`, `convexity`, `days`.

## 3. Assign the level and the case number

1. Put the inputs in app units (see §4 for scaling).
2. **Level by levers.** Take the lowest level L (1 to 5) where, for every input, either (a) the lever is held at L and your value equals the held value exactly, or (b) the lever is free at L and your value is inside L's range. Use the tables in `docs/case-constraints.md` (also in `case-mining-synthetic.md` §2). If no level fits, the observation is outside the case travel. **Drop it from the leveled set** (keep it in a separate "open travel" file if you want).
3. **Raise for tails.** Compute `z = |value − mean| / sd` for each tail lever using NORMAL (vol 25 ± 5, rate 4 ± 1, dividend 1.5 ± 0.5, slope −0.45 ± 0.15, convexity 0.4 ± 0.3). If the largest z is at least 2, the level is at least 4. If at least 3, it is 5. Take the larger of this and the level from step 2. The inputs must still fit that level's ranges, which they do because ranges only widen.
4. **Level 4 and 5 need an event.** Write what happened in `real.event`: the date, the event, and a URL. Examples of what qualifies: an earnings release, a gap down or up, an index crash or short squeeze, a rate shock, a dividend cut or special dividend, a vol spike. State only what the cited source states.
5. **Case number** = `level × 10000 + seed`. For real cases use seeds **9000 to 9999**, counted up from 9000 in the order you add them for that page and level, so a real case number is never the one the generator uses for a synthetic case in the ordinary seed range. (Synthetic seeds may still land in 9000–9999. This is a convention for the future lookup, not a guarantee. UNCONFIRMED.)

Note the real-vs-synthetic difference: the generator draws *every* free tail lever 2 to 3 (L4) or 3 to 4 (L5) sd out. A real L4 or L5 case needs only *one* tail lever at 2 or 3 sd or more. The rest can be ordinary. That is expected, because real events are rarely extreme on every lever at once.

## 4. Scaling and rounding

- **Forward spot is always 100.** Scale: divide every dollar amount (spot, strike, bid, ask) by `spot / 100`. Set `scaledToSpot100: true`. Vols, rates, days and ratios do not change. The forward target is then F/S·100.
- **Price spot** is free from level 2 (range per level). If the real spot is inside the level's range, keep it and set `scaledToSpot100: false`. Otherwise scale to 100 and note it. Level 1 holds spot at 100, so scale.
- Round days to a whole number, rate and dividend to 0.1 (0.01 for a Forward case at level 4 or 5, where those sliders step by 0.01), vol to 0.5, slope to 0.01, convexity to 0.05 (the slider steps), and record the rounded values in `inputs`. Keep the unrounded raw values in `real.raw`. Rounding changes nothing a player can see.

## 5. Flagging 2σ and 3σ real events

Record the z score of every tail lever in `tailSigma`. A real situation qualifies as a hard case when the largest z reaches 2 (level 4) or 3 (level 5). Where to look, as a search list, not as facts:

- Earnings dates: short-dated vol jumps before the release and drops after.
- Index selloffs and vol spikes (March 2020, August 2015, February 2018, August 2024 are candidates to verify: UNCONFIRMED until you cite the source and the date).
- Rate regimes: near-zero rates (2020–2021) and 5%+ rates (2023–2024) on the Treasury curve.
- Special dividends, dividend cuts, and high-yield names for dividend tails.
- Single-name short squeezes and takeovers for slope and convexity tails.

Only the numbers you can cite count. The event description is a label for the reader, not an input.

## 6. Output schema `smirk-cases/1`

```json
{ "schema": "smirk-cases/1", "cases": [ <record>, ... ] }
```

| Field | Type | Rule |
| --- | --- | --- |
| `page` | string | `forward`, `price`, `delta` or `smile` |
| `caseNumber` | integer | 10000 to 59999, leading digit = `level` |
| `level` | integer | the level from §3 |
| `origin` | string | `"real"` |
| `inputs` | object | exactly the page's keys, app units (Forward `spot, days, ratePct, divPct`; Price `spot, days, ratePct, divPct, atmPct`; Delta `days, atmPct, slope`; Smile `atmPct, slope, convexity, days`) |
| `target` | object | what the app computes from `inputs` (Forward `forward`; Price `atmCall`; Delta `strikeOverForward`, the K/F of the strike with the delta the case number asks for, put or call, from `deltaTarget(caseNumber)`; Smile `atm, skew90, rr`). Compute it with `validate-cases`, do not type it |
| `tailSigma` | object | `|z|` per tail lever, 2 decimals (Forward `ratePct, divPct`; Price `ratePct, divPct, atmPct`; Delta `atmPct, slope`; Smile `atmPct, slope, convexity`) |
| `real.ticker` | string | required |
| `real.asOf` | string | ISO 8601 with date and time |
| `real.sourceUrls` | string[] | at least one http(s) URL |
| `real.fields` | object | for each of `spot, strike, bid, ask, ratePct, divPct`: where it came from |
| `real.raw` | object | `spot, strike, side, bid, ask, days, ratePct, divPct`, optional `ivPct`, all **unscaled** |
| `real.scaledToSpot100` | boolean | whether dollar amounts were divided by spot/100 |
| `real.event` | string | required at level 4 and 5 |

CSV form, one row per case, header exactly (nested fields flattened with a dot, `sourceUrls` joined with a space, `fields` as `field=note` pairs joined with `;`):

```
page,caseNumber,level,origin,days,spot,ratePct,divPct,atmPct,slope,convexity,target_forward,target_atmCall,target_strikeOverForward,target_atm,target_skew90,target_rr,real.ticker,real.asOf,real.sourceUrls,real.fields,real.raw.spot,real.raw.strike,real.raw.side,real.raw.bid,real.raw.ask,real.raw.days,real.raw.ratePct,real.raw.divPct,real.raw.ivPct,real.scaledToSpot100,real.event
```

JSON is the source of truth. Convert CSV to JSON before validating.

### One filled example (Delta, level 3)

**FORMAT EXAMPLE ONLY. These are not market data.** The ticker is `EXAMPLE` and the URLs are `example.invalid`. Do not copy the numbers.

```json
{
  "schema": "smirk-cases/1",
  "cases": [
    {
      "page": "delta",
      "caseNumber": 39001,
      "level": 3,
      "origin": "real",
      "inputs": { "days": 45, "atmPct": 28, "slope": -0.5 },
      "target": { "strikeOverForward": 1.0787574483537339 },
      "tailSigma": { "atmPct": 0.6, "slope": 0.33 },
      "real": {
        "ticker": "EXAMPLE",
        "asOf": "2026-01-02T15:30:00-05:00",
        "sourceUrls": [
          "https://example.invalid/option-chain",
          "https://example.invalid/treasury-par-yield-curve"
        ],
        "fields": {
          "spot": "FORMAT EXAMPLE, not market data: chain page, last trade at asOf",
          "strike": "chain page",
          "bid": "chain page",
          "ask": "chain page",
          "ratePct": "Treasury par yield curve, 1.5-month tenor interpolated, converted to continuous compounding",
          "divPct": "implied from put-call parity across the chain"
        },
        "raw": { "spot": 100, "strike": 90, "side": "put", "bid": 0.88, "ask": 0.9, "days": 45, "ratePct": 4.3, "divPct": 1.2, "ivPct": 31.5 },
        "scaledToSpot100": false
      }
    }
  ]
}
```

The exact file, with the target computed to full precision, is `docs/examples/case-real-example.json`. A test validates it.

## 7. Validation rules (what the checker enforces)

```
node --experimental-strip-types scripts/validate-cases.mts cases.json
```

For a real record, all of these:

1. `schema` is `smirk-cases/1`, no duplicate `page:caseNumber`, `caseNumber` is 10000 to 59999 and `level` is its leading digit.
2. `inputs` has exactly the page's keys, each finite and inside the **open** travel (spot 20–400, days 1–365, rate 0–10, dividend 0–8, vol 5–80, slope −1.2 to 0.6, convexity 0–8).
3. `target` equals what the app computes from `inputs`. `tailSigma` equals the z from NORMAL.
4. `level` equals the level §3 assigns: the lowest level whose free and held levers fit, raised to 4 or 5 by a tail lever at 2 or 3 sd. Inputs that fit no level are rejected.
5. Forward `inputs.spot` is 100.
6. `real.ticker`, `real.asOf` (with a time), at least one http(s) `real.sourceUrls`, and a note in `real.fields` for each of spot, strike, bid, ask, ratePct and divPct.
7. `real.raw.days` equals `inputs.days` where the page has days.
8. **No-arbitrage on the raw quote.** With `DF = exp(−r·T)`, `F = S·exp((r−q)·T)`, `T = days/365`, `mid = (bid + ask)/2`, `0 ≤ bid ≤ ask`, and the half-spread as slack:
   - call: `max(0, DF·(F−K)) ≤ mid ≤ DF·F`
   - put: `max(0, DF·(K−F)) ≤ mid ≤ DF·K`
9. Level 4 or 5 has `real.event`.

Checks the tool cannot do, so you do them and write the result in `fields`: (a) put-call parity on at least one strike pair of the chain agrees with your `q` within the bid-ask width; (b) call prices fall as strike rises and put prices rise, across the strikes you fitted; (c) the fitted smile's butterfly is not negative, meaning no strike's mid vol sits so far above its neighbours that a butterfly would have negative value; (d) a longer expiry's total variance `σ²T` is not below a shorter expiry's at the same moneyness, when you have both. If any fails, drop the case.

## 8. Before you hand a file back

- Run the checker. Paste its last line.
- List every case you dropped and why. A long dropped list is a good sign, not a bad one.
- Give the date you read each source. Quotes move.
- State anything you could not verify as UNCONFIRMED. Do not fill it in.
