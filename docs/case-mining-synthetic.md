# Template: generate synthetic cases

Hand this to a person or an agent who will make cases for the options-teaching app (smirkhtml-optionsgraph). A synthetic case is one the app's own generator would draw. You do not invent numbers. You pick a page, a level and a seed, and the generator gives you the case.

**Status, stated plainly.** The app regenerates every case from its number, so synthetic cases already work inside the app and need no import. This file format (`smirk-cases/1`) exists so a batch can be listed, checked, shared and reviewed. Real cases (see `case-mining-real.md`) need an import path that the app does not have yet. UNCONFIRMED until built.

## 1. The case number

Five digits, 10000 to 59999. The leading digit is the level.

| Case numbers | Level | Label |
| --- | --- | --- |
| 10000–19999 | L1 | 10k |
| 20000–29999 | L2 | 20k |
| 30000–39999 | L3 | 30k |
| 40000–49999 | L4 | 40k |
| 50000–59999 | L5 | 50k |

`caseNumber = level × 10000 + seed`, with seed 0 to 9999. The same number always gives the same case on a page. Code: `src/lib/case-number.ts`. Probe has no case number and is not covered here.

## 2. Pages, levers, and what is held

A lever is a changeable input value in the page's equation. At each level some levers are held at a fixed value and the rest are free inside a range. A harder level frees more levers and widens the ranges. Never the other way round.

Held values: Price spot 100, days 30, rate 4%, dividend 1.5%. Forward spot 100, rate 4%, dividend 1.5%. Delta days 30, ATM vol 22%, slope −0.45. Smile ATM vol 22%, slope −0.45, convexity 0.35, days 30. Delta and Smile also use spot 100, rate 4%, dividend 1.5% inside the calculation.

**Price** (target: ATM call price)

| Level | Spot | Days | Rate % | Div % | Vol % |
| --- | --- | --- | --- | --- | --- |
| 1 | held | held | held | held | 15–40 |
| 2 | 70–150 | held | held | held | 15–40 |
| 3 | 70–150 | 10–120 | held | held | 15–40 |
| 4 | 50–180 | 10–160 | 0–6 | held | 12–45 |
| 5 | 40–200 | 10–180 | 0–8 | 0–4 | 10–50 |

**Forward** (target: forward price, spot is held at 100 at every level)

| Level | Days | Rate % | Div % |
| --- | --- | --- | --- |
| 1 | 7–90 | held | held |
| 2 | 7–120 | 0–4 | held |
| 3 | 7–150 | 0–6 | 0–2 |
| 4 | 7–180 | 0–8 | 0–3 |
| 5 | 7–180 | 0–8 | 0–4 |

**Delta** (target: 25-delta put strike ÷ forward)

| Level | Days | ATM vol % | α (slope) |
| --- | --- | --- | --- |
| 1 | held | 15–40 | held |
| 2 | 14–90 | 15–40 | held |
| 3 | 14–120 | 15–40 | −0.9 to 0 |
| 4 | 10–160 | 12–45 | −1.0 to 0.1 |
| 5 | 7–180 | 10–50 | −1.1 to 0.2 |

**Smile** (targets: ATM vol, 90% skew, 25Δ gap; only the reads a free lever can move are asked)

| Level | ATM vol % | α (slope) | β (curvature) | Days | Reads asked |
| --- | --- | --- | --- | --- | --- |
| 1 | 16–40 | held | held | held | ATM |
| 2 | 16–40 | −0.85 to −0.05 | held | held | ATM, 90% skew |
| 3 | 16–40 | −0.85 to −0.05 | 0–1.6 | held | ATM, 90% skew, 25Δ gap |
| 4 | 12–45 | −1.0 to 0.1 | 0–3 | 7–120 | all three |
| 5 | 10–50 | −1.1 to 0.2 | 0–4 | 7–180 | all three |

Grid steps (every drawn value sits on its slider's step, so a player can hit it exactly): days 1, spot 1, vol 0.5, slope 0.01, convexity 0.05. Rate and dividend step by 0.1, except on Forward at levels 4 and 5, where they step by 0.01.

Tolerance (the band around the target that counts as a match) tightens with the level. It is set by the app from the level. Do not put it in the file.

| Level | Price: max(share × price, floor) | Forward ± $ | Delta ± ratio | Smile ± vol |
| --- | --- | --- | --- | --- |
| 1 | 6.5%, floor 0.26 | 0.25 | 0.020 | 0.008 |
| 2 | 5.5%, floor 0.235 | 0.12 | 0.015 | 0.007 |
| 3 | 5%, floor 0.22 | 0.05 | 0.012 | 0.006 |
| 4 | 4.5%, floor 0.20 | 0.02 | 0.010 | 0.005 |
| 5 | 4%, floor 0.20 | 0.01 | 0.008 | 0.004 |

Forward's band used to widen with the level; it now tightens, like the other pages, so a higher level needs a closer match and, at L4 and L5, 0.01-point rate and dividend steps.

## 3. How the hard levels reach 2σ and 3σ

"Normal" is fixed in `NORMAL` (`src/lib/case-ranges.ts`):

| Lever | Mean | sd |
| --- | --- | --- |
| ATM vol | 25% | 5 points |
| Rate | 4% | 1 point |
| Dividend yield | 1.5% | 0.5 point |
| α (slope) | −0.45 | 0.15 |
| β (curvature) | 0.4 | 0.3 |

Level 4 draws every free tail lever **2 to 3 sd** from its mean. Level 5 draws them **3 to 4 sd** from it. The draw is uniform over the grid values that qualify, inside the level's range, on either side. Levels 1 to 3 draw uniformly over the whole range. Spot and days are never tailed.

Tail levers per page: Price rate and vol (L4), rate, dividend and vol (L5). Forward rate and dividend. Delta vol and slope. Smile vol, slope and convexity.

Examples of what that means in the market: a vol spike (vol 35–40%), a near-zero rate (0–1%), a very high rate (6–8%), no dividend or a big one (3%+), a steep put skew (slope −0.9 or steeper), or a fat-winged smile (convexity above 1).

## 4. Deterministic seeding

You do not write a PRNG. For the record, so a rebuild matches the app:

- Generator seed: `caseNumber × 1000 + offset`, offset 1 Forward, 2 Price, 3 Delta, 4 Smile.
- PRNG: the 32-bit generator in `src/lib/cases.ts` (`rng`). One uniform draw per free lever, in a fixed order. A held lever draws nothing.
- Order: Forward days, rate, dividend. Price L1 vol; L2 spot, vol; L3 spot, days, vol; L4 spot, days, rate, vol; L5 spot, rate, dividend, days, vol. Delta days, vol, slope. Smile vol, slope, convexity, days.
- Values are rounded to two decimals after drawing.

The authority is the code. If this paragraph and the code differ, the code wins and this file is wrong.

## 5. Output schema `smirk-cases/1`

A JSON file:

```json
{ "schema": "smirk-cases/1", "cases": [ <record>, ... ] }
```

A record:

| Field | Type | Rule |
| --- | --- | --- |
| `page` | string | `forward`, `price`, `delta` or `smile` |
| `caseNumber` | integer | 10000 to 59999 |
| `level` | integer | 1 to 5, must equal the leading digit of `caseNumber` |
| `origin` | string | `"synthetic"` |
| `inputs` | object | exactly the keys below, in app units |
| `target` | object | exactly the keys below, recomputed from `inputs` |
| `tailSigma` | object | `|z|` from NORMAL for each tail lever on the page, 2 decimals |
| `profile` | string, optional | A label such as `sector:Utilities`. Not used by the generator. See §8. |

`inputs` keys: forward `spot, days, ratePct, divPct`. price `spot, days, ratePct, divPct, atmPct`. delta `days, atmPct, slope`. smile `atmPct, slope, convexity, days`.

`target` keys: forward `forward` (dollars). price `atmCall` (dollars). delta `strikeOverForward` (ratio: K/F of the strike with the delta the case number asks for, `deltaTarget(caseNumber)` in `src/lib/delta-target.ts`; 30421 asks for the 30Δ call). smile `atm`, `skew90`, `rr` (decimals, 0.05 is 5 vol points).

`tailSigma` keys: forward `ratePct, divPct`. price `ratePct, divPct, atmPct`. delta `atmPct, slope`. smile `atmPct, slope, convexity`.

CSV form, one row per case, header exactly:

```
page,caseNumber,level,origin,days,spot,ratePct,divPct,atmPct,slope,convexity,target_forward,target_atmCall,target_strikeOverForward,target_atm,target_skew90,target_rr
```

Leave a cell empty when the page has no such input or target. The JSON file is the source of truth. Convert CSV to JSON before validating.

### One filled example (Delta, level 3, case 30421)

```json
{
  "schema": "smirk-cases/1",
  "cases": [
    {
      "page": "delta",
      "caseNumber": 30421,
      "level": 3,
      "origin": "synthetic",
      "inputs": { "days": 32, "atmPct": 37, "slope": -0.3 },
      "target": { "strikeOverForward": 1.0621623897231396 },
      "tailSigma": { "atmPct": 2.4, "slope": 1 }
    }
  ]
}
```

The same file is in `docs/examples/case-synthetic-example.json` and a test validates it, so it cannot go stale.

## 6. How to make and check a batch

```
node --experimental-strip-types scripts/make-cases.mts <page> <level> <count> [firstSeed]  > cases.json
node --experimental-strip-types scripts/validate-cases.mts cases.json
```

`make-cases` writes the records and validates them before printing. `validate-cases` is the check to run on any file you were handed. Exit code 0 means every record passed.

## 7. Validation rules (what the checker enforces)

1. `schema` is `smirk-cases/1`. No duplicate `page:caseNumber`.
2. `caseNumber` is a whole number 10000 to 59999 and `level` is its leading digit.
3. `inputs` has exactly the page's keys. Each is finite and inside the **open** travel (Price/Forward spot 20–400, days 1–365, rate 0–10, dividend 0–8, vol 5–80; Delta/Smile slope −1.2 to 0.6, convexity 0–8).
4. Each input equals what the generator draws for that number (tolerance 1e-9). A synthetic record you edited by hand fails here. That is the point.
5. `target` equals what the app computes from `inputs` (relative tolerance 1e-6).
6. `tailSigma` matches NORMAL to within 0.01.
7. A synthetic record has no `real` block.

Also check by eye: at levels 4 and 5, every tail lever on the page is 2 to 3 sd (L4) or 3 to 4 sd (L5) out. The unit tests assert this for thousands of numbers, so a failure means the file was not made by the generator.


## 8. Sector-profile cases (illustrative)

A small set of synthetic cases is tagged with a `profile` field such as `"sector:Utilities"`. The field is optional in `smirk-cases/1`. It does not change the generator. Each record still has to equal what the generator draws for that case number (validation rule 4). The cases were found by searching seeds, not by editing numbers.

**These profiles are stylized teaching assumptions, not sourced market data.** No yield, vol or skew number below is taken from an index, a vendor or a paper. They are qualitative regimes you might use in a classroom: utilities pay more than technology, energy vol is jumpy, financials carry a put skew. Treat every band as UNCONFIRMED until someone replaces it with a cited series.

| Sector | Vol % | Div % | α (slope) | β (curvature) | Stylized idea |
| --- | --- | --- | --- | --- | --- |
| Utilities | 12–20 | 2.5–4.0 | −0.35 to −0.10 | 0.1–0.7 | Low vol, high yield, milder skew |
| Consumer Staples | 14–22 | 2.0–3.5 | −0.40 to −0.15 | 0.1–0.8 | Defensive, steady yield, quieter vol |
| Information Technology | 22–40 | 0.0–1.0 | −0.55 to −0.20 | 0.2–1.2 | Growth: higher vol, little or no dividend |
| Energy | 25–45 | 1.5–4.0 | −0.55 to −0.15 | 0.5–2.0 | Commodity-like vol and fatter wings |
| Financials | 18–32 | 1.5–3.0 | −0.90 to −0.45 | 0.3–1.2 | Left-tail / credit-like put skew |
| Health Care | 18–30 | 0.8–2.0 | −0.50 to −0.20 | 0.2–1.0 | Mid vol, modest yield |
| Real Estate | 16–28 | 2.5–4.0 | −0.40 to −0.15 | 0.2–0.9 | High yield (REIT-like), mid vol |

A record is a match only when the *free* levers on that page sit in the profile. Held classroom defaults (Forward dividend 1.5% until level 3, Price dividend until level 5) are not treated as a sector signal. So a high-yield Forward case is level 4 or 5 (where dividend is free and, at those levels, drawn in the tails). A level-5 Forward case also has a tail rate; that rate is a property of the hard level, not of the sector.

Two cases per sector, typically one Forward and one Smile, are in `docs/examples/sector-cases.json` and `docs/examples/sector-cases.csv`. Check them with:

```
node --experimental-strip-types scripts/validate-cases.mts docs/examples/sector-cases.json
```

## 9. Do not


- Do not change a value to make it "look better". The number decides the case.
- Do not reuse a case number on the same page.
- Do not invent a level scheme. The level is the leading digit.
- Do not put tolerance or answer bands in the file. The app sets those.
