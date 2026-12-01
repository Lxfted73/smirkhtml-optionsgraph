# Options teaching app — agent handoff

Interactive desk for learning listed options: forward, price, delta, implied vol, and the smile. The audience is someone new to options, and a beginner moving toward intermediate. Live site: https://lxfted73.github.io/smirkhtml-optionsgraph/ (GitHub Pages, repo `Lxfted73/smirkhtml-optionsgraph`).

This file is the project handoff. The repo was exported from Grok App Builder (`package.json` name is still `app-builder-workspace`; `.grok/` holds that environment’s skills). The original App Builder sandbox contract is preserved at `.grok/app-builder-workspace.md`.

There is no README in the repo root.

## Stack and commands

TanStack Start (React Router) + React 19 + Vite 8 + Tailwind 4 + Recharts + Zustand. Pricing is Black-76 with \(F = S \cdot e^{(r-q)T}\) and \(T = \text{days}/365\) (`src/lib/black76.ts`). CI and the current box use Node 24.

```bash
npm ci                 # or npm install
npm run dev            # 0.0.0.0:8080
npm test               # scripts/**/*.test.mjs, then listed src/lib/*.test.ts
npm run test:delta-snap  # WebKit 402×874 taps for Delta snap chips
npm run test:greeks-snap  # WebKit 402×874 taps for Greeks snap chips (turns the case off first: a Greeks case starts with snap off)
npm run test:greeks-book  # WebKit 402×874: /probe redirect, nav order, Greeks case + Type, Book cases (hidden band, Type with a typographic minus); screenshots to /workspace
npm run test:price-story-switch  # WebKit 402×874: Price story above the card rewrites it in place
npm run test:price-hard-mode     # WebKit 402×874: Price hard mode budget, twist, ghost run, time decay
npm run test:glow-fade   # WebKit 402×874: inside glow fades out slowly, resumes mid-fade, short under reduced motion
npm run test:dock-target # WebKit 402×874: Greeks/Book pinned target line in the dock
npm run test:smile-markers       # see scripts/smile-markers-mobile.mjs (25ΔP/25ΔC dots, no 90% dot)
npm run typecheck      # tsc --noEmit
npm run lint           # eslint .
npm run format         # prettier --write .
npm run build:pages    # GITHUB_PAGES=1 vite build + scripts/finish-pages.mjs
```

`build:pages` writes `dist/client` with base `/smirkhtml-optionsgraph/`. The finish script copies the shell to `index.html` and `404.html` (GitHub Pages uses the 404 as the SPA fallback for deep links such as `/price`). The prerender crawl only lists `/`.

### Lint (as of this writing)

`npm run lint` is **not clean**: 2 errors, 24 warnings (baseline as of the Delta-targets batch; the list below is older and partial), plus two more `guess.reset` exhaustive-deps warnings of the same kind in `greeks.tsx` and `book.tsx`.

- **Error:** empty block in `src/lib/app-data/client.server.ts` (App Builder scaffold; the teaching pages do not use it).
- **Warnings:** unused `GREEKS_TRAVEL` import in `src/components/desk-ui.tsx`; `react-refresh/only-export-components` on `desk-ui.tsx` and `type-panel.tsx`; `react-hooks/exhaustive-deps` on `guess.reset` effects in `index.tsx`, `price.tsx`, `delta.tsx`, `smile.tsx`.

Do not “fix” these in a drive-by unless the task is lint.

## Directory map

| Path | Role |
| --- | --- |
| `src/lib/black76.ts` | Forward, Black-76 quotes, smile vol, 25-delta strikes, Greeks |
| `src/lib/case-ranges.ts` | Open vs case slider travel; `NORMAL` and `TAIL_SIGMA`; IV days/strikes; **source of truth for ranges** |
| `src/lib/cases.ts` | Target generators (seeded). Price bands (`PRICE_TOLERANCE` share/floor) live here |
| `src/lib/case-number.ts` | Case numbers 10000–59999, `?case=` |
| `src/lib/case-starts.ts` | Seeded lever starts that must open outside the band |
| `src/lib/case-constraints.ts` | Seeded live constraints (offset 302): ATM call, fixed-delta, earnings, futures, etc. |
| `src/lib/case-solvability.ts` | Exhaustive winnability check: live cases 10000–59999, slider and Type, every quiz page |
| `src/lib/case-solvable.ts` | Independent cross-check: walks each page's real slider stops (travel and holds mirrored from the routes), witness first, then search. `case-solvable.test.ts` samples every 4th seed per level plus 33186 (about 9 s) to keep `npm test` quick |
| `src/lib/price-stories.ts` | Price story picker: eight businesses (`TALE_ORDER`: stock, feed mill, airline fuel, coffee roaster, grain farmer, importer FX, power-plant gas, copper buyer). No delta words |
| `src/lib/fold-text.ts` | `foldDefinition`: definitions over 320 chars show two sentences, then More |
| `src/lib/case-live.ts` | Live wrappers over the raw generators; pages should use these |
| `src/lib/case-stories.ts` | Fuller case stories on Forward, Delta, IV, Smile (offset 202 per page). Smile stories follow the case shape and pick names that fit a futures or earnings line |
| `src/lib/smile-lesson.ts` | The Smile cases as played: one-knob-at-a-time ladder, shapes, 25Δ wing reads (RR, BF, put over ATM), starts, reasons, task lines, wing quotes |
| `src/lib/smile-compare.ts`, `smile-shapes.ts` | Smile free practice: ghost curves and story shapes |
| `src/lib/moneyness.ts` | ATM/ITM/OTM, parity, intrinsic vs time value, K/F and log-moneyness |
| `src/lib/scenario-nouns.ts` | Price slider nouns and “Things to note” for presets and seeded case lines |
| `src/lib/chart-lit.ts` | Type-mode-only chart glow after an inside submit |
| `src/lib/inside-pulse.ts` | One-shot 400ms inside-band pulse (CaseMark and ChartDock) |
| `src/lib/case-schema.ts` | Interchange format `smirk-cases/1` |
| `src/lib/case-reasons.ts` | Why a case clipped a lever |
| `src/lib/equations.ts` | Bottom-of-page formulas and “where” lists |
| `src/lib/lever-definitions.ts` | Slider definitions (α is “α (slope)”, β is “β (curvature)”; \(k = \ln(K/F)\) is the shared variable, not α or β) |
| `src/lib/desk-store.ts` | Zustand levers and case numbers |
| `src/lib/type-mode.ts`, `use-type-mode.ts`, `page-type-steps.ts` | Shared Type-mode URL, feedback, steps |
| `src/lib/iv-type.ts`, `iv-steps.ts` | IV-specific Type-mode miss text and steps |
| `src/lib/*-presets.ts` | Named teaching presets (Forward, Price, Delta) |
| `src/lib/intro-examples.ts` | Intro “Go deeper” numbers, computed from Black-76 |
| `src/lib/delta-snap.ts` | Inspection snap (Delta and Greeks): ATM and 10/25/50/75/90 call Δ strikes. Also Smile-page 90% / 25ΔP / 25ΔC read markers (`smileReadMarkers`) |
| `src/lib/app-href.ts` | In-app hrefs that keep the Pages base path |
| `src/components/desk-ui.tsx` | Shell, nav, charts, Guide, help jump, preset rows, CaseMark, ChartDock |
| `src/components/inspection-snap.tsx` | Shared Delta/Greeks snap bar (compact on mobile) |
| `src/components/moneyness-link.tsx` | “More on Price →” jump to `#def-moneyness` |
| `src/components/type-panel.tsx` | Shared Slide/Type tabs, type form, Show steps |
| `src/routes/intro.tsx` | Intro |
| `src/routes/index.tsx` | Forward (`/`) |
| `src/routes/price.tsx`, `delta.tsx`, `iv.tsx`, `smile.tsx`, `greeks.tsx`, `strategies.tsx` | The other pages |
| `src/lib/greeks-cases.ts` | Greeks page scored cases (targets a Greek at the reader strike), starts, task lines, Type steps |
| `src/lib/book-cases.ts` | Book page desk tasks (hedge, event vega, P&L explain, rebalance, vega limit), all from Black-76 |
| `src/routes/book.tsx`, `src/routes/greeks.tsx`, `src/routes/probe.tsx` | Book; Greeks (was Probe); `/probe` → `/greeks` redirect |
| `src/lib/strategies.ts` | Illustrative hedge book, expiry payoffs, and 100-share delta-hedge counts, all from Black-76 |
| `src/lib/price-compare.ts` | Price Compare ghosts: pin/label/cap, same 70–130% of F grid as the live chart |
| `src/components/strategies-link.tsx` | “More on Strategies →” jump, optionally to a section hash |
| `src/routeTree.gen.ts` | Generated route tree. Add pages under `src/routes/`; do not edit this file by hand |
| `scripts/make-cases.mts`, `validate-cases.mts` | Write / check `smirk-cases/1` files |
| `scripts/finish-pages.mjs` | Pages base path and 404 shell |
| `docs/case-constraints.md` | Case-range intent (implement against `case-ranges.ts`, not a second copy of the numbers) |
| `docs/case-mining-synthetic.md`, `docs/case-mining-real.md` | How to batch and review cases |

## Pages (nav order)

Nav in `desk-ui.tsx`: Intro, Forward, Price, Delta, IV, Smile, Greeks, Strategies, Book. On a phone the nav is one horizontally scrollable row so a ninth item does not wrap or widen the page.

| Page | Route | One-line question |
| --- | --- | --- |
| Intro | `/intro` | Start here if options are new: short sections with a “Go deeper” toggle (no quizzes). |
| Forward | `/` | What is the forward \(F = S\cdot\exp((r-q)T)\), and what moves it? |
| Price | `/price` | What does the option cost under Black-76, and which inputs produce a given fee? |
| Delta | `/delta` | How much does the option move for a small move in the forward, and which strike has the asked delta (a put or a call, see **Delta targets**)? The reader strike (“Read at strike (doesn't change the curve)”) snaps to ATM and 10/25/50/75/90 call Δ (put equivalents are the same strikes). |
| IV | `/iv` | Given one option’s market price, what vol makes the model price match it? |
| Smile | `/smile` | How does vol change across strikes? \(\sigma(k)=\sigma_{\mathrm{ATM}}+\alpha k+\beta k^2\), built from three knobs: level (ATM vol), skew (α → risk reversal) and curvature (β → butterfly). The strike axis carries the Delta names (10ΔP, 25ΔP, ATM, 25ΔC, 10ΔC); the 25Δ put dot is white, the 25Δ call dot brass; under the chart each marked strike shows its vol and Black-76 price. Free practice adds story shapes and Compare ghosts. |
| Greeks | `/greeks` (was Probe at `/probe`; `src/routes/probe.tsx` now only redirects to `/greeks`, keeping `?case=` and the hash) | At one strike, what are the Black-76 pieces and the Greeks? Scored cases ask for a Greek at the reader strike (see **Greeks cases**). The strike selector snaps to ATM and 10/25/50/75/90 call Δ, same helper as Delta. |
| Strategies | `/strategies` | How do you offset a stock you already hold? Protective put, covered call, collar, and a delta hedge, with computed Black-76 costs. Read-and-explore; no cases. |
| Book | `/book` | Desk tasks with the Greeks as tools: hedge sizing, event vega, P&L explain, rebalance, vega limit. Case-only (no free practice). See **Book**. |

IV is one option (price → vol). Smile is the curve across strikes. After an IV case is inside, a link hands off to Smile at the same case number.

**Inspection snap** (`delta-snap.ts`, shared bar in `inspection-snap.tsx`): Delta and Greeks both have a gold inspection line, labelled ticks, a strike slider, and chips in strike order with signed names: strikes above 50 call Δ are named as puts, `10Δ put (−10)`, `25Δ put (−25)`, ATM, `50Δ call (+50)`, `25Δ call (+25)`, `10Δ call (+10)` (ids stay `call-90`… so `call-75` is the 25Δ put, put Δ = call Δ − 1). Ticks read `25ΔP` / `25ΔC`. Snap pulls the *inspection* strike (K as a percent of F) onto the nearest tick inside a window of about 2% of F. It does **not** move the other levers (days, ATM vol, α, β). On Delta the case is still “put the 25Δ put on the band” by changing those levers, so snapping the readout does not solve the case. 50Δ is not ATM: ATM is \(K=F\); 50Δ is \(K=F\cdot\exp(\tfrac12\sigma^2 T)\). A 25Δ call is the same strike as a 75Δ put. Chips for strikes that fall off the chart (or, on Greeks, outside the current 80–120 case travel) are disabled. Snap targets are **forward** call delta \(N(d1)\). the Greeks page’s Delta row is **spot** delta \(e^{-qT}N(d1)\), so a 25Δ tick can read a little under 0.250; Greeks then shows one short clarifying line. `npm run test:delta-snap` and `npm run test:greeks-snap` tap the chips in WebKit at 402×874. On phones the chips are one horizontally scrollable row (`InspectionSnapBar dense`, `min-h-9`) on both Delta and Greeks; the WebKit scripts scroll the row to tap a chip. Delta and Greeks also use a shorter `ChartFrame` (`32svh`). The Smile chart’s `readMarks` dots are the 25ΔP (white) and 25ΔC (brass) only (`smileReadMarkers` still returns the 90% point for tests; the chart drops it), and Smile passes the Delta tick names as `snapTicks`, so the Greeks page’s snap ticks are not cluttered.


**Delta targets** (`delta-target.ts`, seed offset **503**, picked by `deltaAsk` in `cases.ts`). Each Delta case asks for one put or call delta; the answer is that strike as K/F. Pool by level: L1 25Δ put/call; L2 10Δ and 25Δ put/call (both snappable); L3 20Δ, 30Δ; L4 15/20/30/35Δ; L5 15/20/30/35/40Δ (L3+ use only deltas with no snap chip, so snapping can't shortcut; 50Δ is left out because its strike barely moves). `deltaAsk` mirrors the live constraint (earnings: 7 days; vol starts at ≥40, capped at the level's vol max, and stays **free**, it is no longer held at L3+, because a held vol at 7 days pinned ~557/2000 starts inside the band) and cycles the pool from the seeded pick until the target sits on the 72–128% chart for both the live and raw inputs and some free-lever corner moves it out of the band; if none can move, it keeps the first on-chart pick. Goal line (Joseph likes it, keep it): “Goal: the put with delta −0.30 (the 30Δ put) has to sit inside the band…”, plus a snap note (“A snap chip sits on…” at L1–L2, “No snap chip sits on the 30Δ put. Read the curve where the put line crosses −0.30.” at L3+). The case story, fixed-delta constraint line (`deltaFixedLine`), Show steps (`deltaTypeSteps(…, ask)`) and CaseMark row (`30Δ put (Δ −0.30) strike, K/F`) all read the same ask. The chart draws a dashed brass line at the asked Δ in a case. `strikeForDelta` solves the strike by bisection in log-moneyness on the smile (convexity 0.35).

**Delta reader vs levers.** The strike slider is a reader, not a lever: a dashed box (`delta-probe-slider`) with the kicker “Reader · moves the gold line and dots, not the curves” and label “Read at strike (doesn't change the curve)”; the gold line and two dots (brass on the call curve, white on the put curve) follow it. Case levers sit in `delta-case-levers` under “Case levers · these move the curves”. Greeks uses the same reader pattern (see **Greeks structure**). Mobile: Delta snap chips are one horizontally scrollable row (`InspectionSnapBar dense`, chips `min-h-9`), level buttons and Slide/Type tabs `min-h-9` (`md:min-h-11`), presets `min-h-9`; the Delta dock went from 449px to 270px at 402×874, so the sliders and the pinned chart fit one viewport.

**Examples (presets) out of the case path.** `PresetSlot` (`desk-ui.tsx`): in free practice the preset row shows where it always did; with a case on, the preset row moves below the levers / Type panel, folded into a closed “Examples (free practice; picking one turns Case off)” disclosure (`case-examples`), on Forward, Price, Delta and Greeks. IV and Smile have no presets. Case-page order with a case on is therefore: Case switch, levels, Slide/Type, CaseMark (Goal), pinned chart, levers or Type panel, then Examples, then the Guide. Price adds its Story picker and story text between Slide/Type (and the L4/L5 Hard mode toggle) and CaseMark: the story sets the scene before the task. Forward, Delta, IV and Smile have no picker; their story is already the first text in CaseMark, so they are story-first without a change.

**Collapsible definitions.** The Guide’s Definitions is a `<details id="definitions">`, open by default (anchors, the Stuck link and help menu still open it via `openDetails`). Every open disclosure with definitions (Guide Definitions, each lever “Definition”, Greeks readout rows, Deeper notes) ends with a `HideBar`: a sticky “▴ Hide …” pill pinned at `bottom: calc(0.5rem + env(safe-area-inset-bottom))` while its section is on screen, left-aligned so it clears the “?” button. Tapping it runs `collapseAndReveal` (`help-jump.ts`): closes the disclosure, then scrolls its header back on screen below the nav and any stuck chart dock (uses `visualViewport` height for Safari’s dynamic toolbar). `npm run test:hide-defs` (`scripts/hide-defs-mobile.mjs`, WebKit 402×874, isMobile) checks every case page plus Greeks, and the Forward inside glow/ring (breathing, static under reduced motion).

## Case numbers

Five digits, 10000–59999 (`src/lib/case-number.ts`). The leading digit is the level (1–5, shown as 10k–50k). The last four digits are the seed. The same number is always the same case. Share it as `?case=30421`. `?mode=type` selects Type mode (Slide is the default and is omitted from the URL). `searchWithCase` keeps other params.

Generators use seed `caseNumber × 1000 + offset`:

| Page | Target offset | Start offset |
| --- | --- | --- |
| Forward | 1 | 101 |
| Price | 2 | 102 |
| Delta | 3 | 103 |
| Smile | 4 | 104 |
| IV | 5 | 105 |
| Greeks | 6 | 106 |
| Book | 7 (case) | 107 |

IV also forks `+17` for days (L3+) and `+19` for the single strike pick, so adding those draws does not scramble the hidden ATM vol or smile. Starts retry up to 32 times (`START_TRIES`) plus corners, and must open **outside** the match band.

A lever missing from `*_CASE[level]` is held at `*_HELD`. Harder levels may free more levers; tests require that ranges only widen with level and that match bands tighten (`src/lib/case-levels.test.ts`, `case-ranges.test.ts`). Exception: Delta **earnings** cases use an adaptive live band (`deltaLiveCase`: half-width = min(level tolerance, 0.4 × the farthest the free levers can push the asked strike from the target)), so an L1 earnings band can be narrower than an L5 non-earnings band. Every live Delta case starts outside its band (`delta-target.test.ts`, ≥ 0.008 wide).

**Bands (half-width unless noted):**

- Forward \(F\): 0.25, 0.12, 0.05, 0.03, 0.015 (L4/L5 were 0.02/0.01; widened a bit when every L4/L5 case became multi-lever, see **Level progression**)
- Price ATM call: \(\max(\text{share}\times\text{target}, \text{floor})\) with share 6.5%, 5.5%, 5%, 4.5%, 4% and floors 0.26, 0.235, 0.22, 0.20, 0.20
- Delta 25Δ put as \(K/F\): 0.02, 0.015, 0.012, 0.01, 0.008
- Smile (vol units): 0.008 … 0.004 for ATM, 25Δ put minus ATM, and risk reversal; half that for the butterfly (it moves less per knob step). Rows by level: see **Smile lesson** below
- IV model price, dollars: 0.15, 0.10, 0.06, 0.04, 0.025. One strike per case, from the level pool (L1–L2 ATM; L3 `{90,100,110}`; L4–L5 `{90,95,100,105,110}`). Days held at 30 on L1–L2; L3 14–120, L4 10–160, L5 7–180

`NORMAL` (vol 25±5, rate 4±1, div 1.5±0.5, slope −0.45±0.15, convexity 0.4±0.3) plus `TAIL_SIGMA` (L4 = 2σ, L5 = 3σ) only decide where L4/L5 **targets** are drawn inside the existing travel; they do not widen the sliders.

Default store cases: Forward 10842, Price 10003, Delta 10312, Smile 10188, IV 10420.

## Presets

Named teaching examples, not case numbers. Picking one turns that page’s Case off and sets the levers. Rates, vols, and yields are **illustrative**. Each set is tested to sit inside open travel.

- **Forward** (`forward-presets.ts`): Utility short, Growth tech, Zero-rate era, High-rate 2023, q equals r, 180-day LEAP, REIT, Index-like
- **Price** (`price-presets.ts`): 25 teaching scenarios in a grouped dropdown (Everyday names, Events and high vol, Moneyness, Time and rates, Index and futures). The original eight (Calm blue-chip, Earnings week, Deep ITM call, OTM lottery call, 180-day LEAP, High-rate 2023, High-dividend stock, Put-call parity) keep the same levers. New ones include a low-vol utility, pre-earnings stock, meme-style high IV, gold and crude futures (q = r so F = S), equity index, zero-rate era, short-dated and 365-day tenors, and deep ITM/OTM puts. The chip row was folded into the dropdown for mobile. Case-number scenario lines in `price-case-scenarios.ts` are unchanged.
- **Delta** (`delta-presets.ts`): the Price-like set where it still makes sense, plus a 25-delta put. The dollar line (stock up $1, option move, 100-contract hedge, rough ITM probability) is computed from `quoteAt`, not invented
- **Smile** free practice has story shapes (`smile-shapes.ts`: Calm (flat), Everyday equity, Crash fear, Drought scare, Earnings event; illustrative values) that set ATM vol, α and β together, and **Compare** (`smile-compare.ts`): Pin curve keeps up to three faded, dashed brass ghosts of the vol curve, labelled by what differs (e.g. `ATM 15%`), reusing Price Compare’s dashes and opacity. Shapes and Compare are hidden and ghosts cleared while a case is on.
- **Price case scenarios** (`price-case-scenarios.ts`, offset **202**, distinct from the target offset 2 and the start offset 102): every Price case gets one short illustrative line, chosen from a pool of twenty, that fits its vol / days / rate / dividend buckets (high vol → event or earnings style; days ≥ 90 → a LEAP line). Same muted one-line style, no new colors. Shown in the case card as “· illustrative”. The `.line` field stays ≤ 40 characters and has no periods; fuller stories and “Things to note” live in side maps keyed by that line, so the seed-to-line mapping does not move.
- **Case stories** (`case-stories.ts`, also offset 202, independently per page): Forward, Delta, IV, and Smile each get a two- or three-sentence story built from the **live** case (`*LiveCase`), so constraints such as futures (q = r, F = S: the story says the forward sits at spot) or earnings (short time to expiry) are reflected, without revealing the answer.
- **Price page order**: Case switch, levels, holds, Slide/Type, Hard mode toggle (L4/L5 with a case on), **Story picker** (`price-story`, `price-story-select`, default Random; Short/Full) **and story text**, then CaseMark, pinned chart (with one readout line and, in hard mode, the hard status line), hard-mode panel, caption, Black-76 row, Compare, presets, levers, then (case on) the Examples disclosure. Switching the story rewrites the case card story, task line (`case-task`), lever names and the Type-mode held list in place, with no reload (`npm run test:price-story-switch`, before/after shots). The select is `appearance-none` with its own ▾ (WebKit on iOS otherwise paints a light box that hides the label). Story time words follow the live case's days (`timeWords` / `fillTime` in `price-stories.ts`: ≤10 days “week”, ≤45 “weeks”, ≤120 “a few months”, else “several months”), so a 7-day case never says “in a few months”. The task line lists every held lever, including the live case's extra holds (`priceTaskLine(level, nouns, live.extraHoldKeys)`; the strike is a readout and is never listed). Price chart tooltip: one compact line (`ChartTip inline`, “K 81.3 · Call 17.94 · Put 1.52”), pinned to the top of the plot (`position {y:0}`, `allowEscapeViewBox` false), so it does not cover the curves or your point. The Price dock uses `ChartFrame compact="tight"` (`18svh`, max 11rem, min 7rem; about 188px of dock at 402×874, was 250px). The story picker defaults to **Random (the case picks)**; choosing a story rewrites the whole case text through `priceCaseText` (`price-story-view.ts`): story, constraint line (a stock story on a futures case reads “quoted on stock-index futures”; a business story never says earnings, dividend or share price), lever nouns (`taleNouns`), task line (`priceTaskLine`) and held-list names. Random on a futures case picks a seeded commodity/FX tale (offset **606**). Story choice never changes numbers (tested). Stock and Feed mill are entries in the 8-story picker only (the separate buttons were removed in 4b27b69; `price-dock.test.ts` guards both). Slider −/+ are 48px, track 8px, thumb 32px.
- **Scenario nouns and notes** (`scenario-nouns.ts`): when a Price teaching preset or a seeded case line is active, slider summaries and definitions use that scenario’s names (for example “Crude futures price (S)”), with the symbol kept. With no scenario, they fall back to the generic labels. Each preset and seeded line also has a short “Things to note” decision consequence, educational, not advice.
- **Greeks** has six teaching presets reused from Delta (calm blue-chip, earnings week, deep ITM call, OTM lottery, 180-day LEAP, 25-delta put). Its scored cases are separate (see **Greeks cases**)
- **Greeks structure** (matches the other pages; scored cases since the rename, see **Greeks cases**): snap chips in one dense row; a held line (`greeks-held`: “Held by the case: Spot · Rate · Yield · β” with a case on, “Carried in, not moved here: … (set spot, rate and yield on Forward or Price)” with it off); the strike slider is a **reader** in a dashed box (“Reader · moves the gold line, not the curve”, label “Read at strike (doesn't change the curve)”, same as Delta); the levers sit under `greeks-levers` “Levers · these move the curve and the prices”; presets use the compact 36px buttons (`min-h-9 px-2.5 text-xs`, `md:min-h-11 md:text-sm`) and fold into Examples with Case on; the definitions list opens with refreshers in nav order (Tenor from Forward, Vol σ from Price, Delta from Delta, Smile from Smile) before Black-76, and every definition block is Hide-able. Internal names that say “probe” (`probePct`, `snapProbePct`, `model.probe`, `delta-probe-*` test ids) mean the reader strike, not the old page, and were left as is.

**Smile lesson** (`smile-lesson.ts`, read through `smileLiveCase` / `smileLiveStart`; the raw `smileInputs` / `smileCase` / `SMILE_CASE` stay unchanged for case files and the schema). The ladder first teaches **reading the current smile as it is** (the ATM level, then the vol at a named strike), then **the sentiment the shape implies** (skew = puts bid vs calls bid; curvature = both wings bid, tail/event fear). Diagnosis behind the earlier rewrite still applies: do not open on an already-bent curve at L1, do not ask coupled reads before the knobs that set them are free, hold days at 90 so the 25Δ strikes stay put, and name risk reversal and butterfly when they are the question.

| Level | Stage | Free knob(s) | Held | Tracked value (units) |
| --- | --- | --- | --- | --- |
| 1 | Read the curve | ATM vol 12–40 | α 0, β 0 (flat) | ATM vol (%) |
| 2 | Read the curve | α −1 to 0.4 | ATM (case value), β 0 | 25Δ put vol (%) — the vol sitting at that strike, not the gap over ATM |
| 3 | Sentiment | β 0–2.5 | ATM (case value), α 0 | butterfly, vol points (wings over ATM) |
| 4 | Sentiment | α −1 to 0.4, β 0–1.8 | ATM (case value) | risk reversal and butterfly, vol points |
| 5 | Sentiment | ATM 10–45, α −1.1 to 0.4, β 0–1.5 | — | ATM vol, risk reversal and butterfly |

Days are held at 90 (a 3-month tenor) in every Smile case; days are a lever only in free practice. This is a deliberate, Smile-only exception to “a harder level does not re-hold a lever”: each level isolates the knob it teaches. Shapes are drawn per case at offset **404** (starts at **405**): L1 flat; L2 crash fear (α < 0) or drought scare (α > 0); L3 earnings event (β); L4–L5 crash, drought, event, or balanced (risk reversal centred on 0 with α solved for zero RR, then snapped to the grid). An earnings constraint forces the event shape once β is a knob and never pairs with the drought (commodity) story. β travel is capped so every setting in the case travel still has a 25Δ put and call (with a quadratic in k a large β makes call delta never fall to 0.25; `wingsOk` flags that in free practice). Risk reversal here is put vol minus call vol (FX quotes it the other way; the terms list says so). Identity used in Show steps: 25Δ put minus ATM = BF + RR/2.

**Goal, stacked curves, markers** (`smile-progress.ts`). Each case card has a “Why this goal” line (`smileGoalWhy`, in `thingsToNote`) that states a desk/learning reason, names the tracked value and its units, and is educational only (CaseMark adds “For teaching, not advice.”). The stage line under the level chips is `smile-stage`. While a case is on, the chart stacks: **Yours** (solid brass), **Target** (white dashed — the answer smile), and a reference (L1: “Where you began”, muted dotted; L2+: “Calm (flat at this ATM)”, so a tilted or bent target can be seen against a curve with the same level and no sentiment). Free-practice Compare ghosts still work with Case off; they are not used during a case. A **target crosshair** and a **you** filled dot sit at the tracked strike and vol (25Δ put remains white, 25Δ call brass, ATM uses the foreground colour). Risk reversal and butterfly are differences, so the wings that define them are marked; the distance line still names the difference. Pinned under the chart (`smile-progress`): “ATM vol: now 18.00% → target 22.00%, 4.00 pts away, closer.” Closer/farther is versus the case start; “inside” when the live value is in the band. The case band in the card stays secondary. Levers keep the existing grid (`SMILE_KNOB_STEP`: vol 0.5, slope 0.01, convexity 0.05) so cases stay solvable; each free-knob step moves the tracked value (tested), and the case-on slider hint tells you to watch the You marker and the distance line, which update as the lever moves.

## Forward page

- **Task line** is built from the live case (`forwardTaskLine` + `forwardHeldByCase` in `forward-view.ts`), so futures cases read “Dividend yield moves. Days, rate and spot are held.” Locked notes use `live.locks`.
- **Inside on the chart** (`ForwardChart inside`): the band strip breathes (`band-breathe`, fill-opacity, 5 s) and your point (days, F) gets a filled brass dot with a breathing ring (`inside-ring`, 5 s). Outside, the dot is hollow. Both are static under reduced motion. In Type mode before a guess (case on) the dot is hidden. The y-domain (`forwardYDomain`) pads around spot, the curve and the band so a narrow band reads as a strip, not the whole plot.
- **Tenor vs rate**: levers are labelled “Rate (per year)”, “Dividend yield (per year)”, “Days (tenor)” (display `67d · 0.18 yr`). Under the chart, `carryLine` (`forward-carry.ts`) reads “Carry over this tenor ≈ (r − q) × T = 2.5%/yr × 0.18 yr ≈ 0.46%. Exact: F = 100.46.” The app compounds continuously, so the product is “about” and the exact F is shown. In Type mode with the case on and no guess yet, `carryLineGeneral` shows only held numbers and symbols, no forward. The Tenor term has the worked example (4%/yr, 3 months → about 1%, F ≈ 101.01) and says tenor is only time, not a return anyone wants.
- **Story names the client** (`FORWARD_CLIENTS` in `case-stories.ts`, 18 counterparties across commodities, energy, metals, FX and equities; `forwardClient(id)` = pool[(id·7) mod 18], so neighbouring cases differ): “You are a dealer quoting a 47-day forward price on corn to a feed mill, who wants to lock in next season’s corn cost.” Futures cases say “futures price” and “Set q = r”; days appear only when the case holds them. No market data is invented. The old “blue-chip” equity line (where “chip” kept appearing) is gone.
- Stories say “time to expiry is short (a month or less)” / “one to four months” / “four months or more” rather than “tenor”.

## Type mode

On every case page: Forward, Price, Delta, IV, Smile, Greeks, Book. Book answer cases use coarse feedback on every level (an exact miss would give the answer away in one try).

- Slide is default. Type: numeric inputs for each **free** lever, Submit / Enter, `inputMode=decimal`
- The match band is shown and checked at every level when the case is on
- The “yours” marker / crossing is hidden until a guess is submitted (`yoursLabel: "—"`)
- **L1–L2, case on:** coarse only — “Too low/high — a lot | a bit | very close”, no digits. Then “Inside.”
- **L3+, or case off:** exact signed miss
- IV buckets (vs true vol, in vol points): \(>5\) a lot, \(\ge 1\) a bit, else very close if still outside. Exact form: “Too low by 3.2 vol pts ($0.41)”
- Other pages use `typeOutputMessage` + `missToBand` (signed distance to the nearer band edge). Buckets: Forward \(>2\) / \(\ge 0.5\) dollars; Price \(>1\) / \(\ge 0.25\) dollars; Delta \(>0.05\) / \(\ge 0.015\) in \(K/F\); Smile \(>0.05\) / \(\ge 0.01\) in vol
- “Show steps” is collapsed by default. It may fill this case’s **known** inputs and the method, and must not print the solved value. IV: `iv-steps.ts`. Other case pages: `page-type-steps.ts` + shared `TypePanel`
- IV still has its own type form; the other four case pages share `TypePanel`
- **Inside glow** (`insideGlowClass` in `inside-pulse.ts`): while the answer is inside the band, CaseMark and the chart dock keep a slow breathing glow (`inside-breathe`, 5 s cycle, 0.2 Hz, soft brass to warm white, no sound), in Slide and Type mode, for as long as it stays inside. Keep any cycle at 4–6 s; nothing may flash in the 3–30 Hz range. `prefers-reduced-motion` gets a static glow. This replaces the old rule that Slide mode does not glow. **Fade-out**: the breathing shadow lives on the host's `::after` overlay (`.inside-glow-host`, always added by `insideGlowClass`; the host must be positioned: CaseMark is `relative`, ChartDock `sticky` / `md:relative`). The overlay breathes all the time and only its opacity changes: in over `INSIDE_FADE_IN_MS` (400ms), out over `INSIDE_FADE_OUT_MS` (1800ms, plain ease-out) when you leave the band, so the glow never vanishes at once; re-entering mid-fade transitions opacity back up from where it was (breath stays in phase). Reduced motion: static glow and a 150ms fade (`INSIDE_FADE_REDUCED_MS`). Applies to every page using CaseMark / ChartDock (Forward, Price, Delta, IV, Smile, Greeks, Book). The in-chart band strip / Forward ring (`band-breathe`, `inside-ring`) still switch off at once. `npm run test:glow-fade` measures the overlay opacity in WebKit (mid-fade, resume, gone, reduced).
- **Chart glow** (`typeChartLit`): in Type mode, after a submitted guess lands, the dock uses `chart-lit`, which is the same breathing animation plus a brass wash, and clears when the typed input is dirty.
- **Held list** (`type-held.ts`, `HeldList` in `type-panel.tsx`, `data-testid="type-held"`): in Type mode every case page shows one compact line above the inputs, “Held: Spot 100 · Rate 4.00%/yr · Yield 1.50%/yr · Tenor 67d (0.18 yr) · Vol 20.0%”, so the learner can compute. `heldForType(all, typedKeys, solvedKeys)` drops every typed lever (the learner’s answer) and any solved key; IV passes `["vol"]` and adds the strike. Never add the target or solved value to it. Delta/Smile add α (and β on Smile).
- **Inside pulse** (400ms `inside-enter`): a one-shot pulse the first time a case lands in the band, layered on the glow. Off under reduced motion.

## Live constraints

Pages should read `priceLiveCase` / `forwardLiveCase` / `deltaLiveCase` / `ivLiveCase` / `smileLiveCase` (and the matching `*LiveStart`) from `case-live.ts`. Raw `priceInputs`, `priceCase`, and the other generators stay unchanged so range tests and the Price line mapping do not move. Constraints are seeded at offset **302**. Case numbers stay deterministic; the live content of a number can differ from the pre-wrapper generators.

Fixed-delta never appears on Forward or Price (Delta comes later in the nav). Futures and rate-shock may change r, q, or days on Price, Forward, and IV. On Delta and Smile, futures is story-only: those pages have no r or q levers, and writing the shared store would leak onto Price. Locked levers are visibly disabled. Forward futures locks rate and days, frees dividend, and targets \(F=S\). The locked rate is snapped onto the dividend travel the page actually gives (L3 is 0–2%, narrower than the rate range), and a short tenor is lengthened when needed, so a start at a dividend extreme can sit outside the band and q = r is reachable. On IV, if the smile vol at the quoted strike sits off the vol slider, the market price is re-solved from the nearest in-range 0.5-grid vol. Every live case 10000–59999 on Forward, Price, Delta, IV, and Smile is checked for a reachable slider state and a Type answer (`case-solvability.ts`).

| Page | L1–L2 | L3 | L4–L5 |
| --- | --- | --- | --- |
| Forward | L1 open; L2 open or rate shock | open, futures or rate shock | open only (multi-lever) |
| Price | ATM call, futures, earnings | + premium budget, rate shock, breakeven | + parity and combined constraints |
| Delta | fixed-delta, earnings, futures (story-only) | same | + combined fixed-delta with earnings or futures |
| IV | ATM call, earnings, futures | + premium budget, fixed-delta, rate shock | + combined fixed-delta with earnings or futures |
| Smile | ATM call, earnings, futures (all story-only: days stay at 90; earnings picks the event shape once β is free and never the drought story) | + fixed-delta (wings read at the 25Δ put, Δ −0.25, and 25Δ call, Δ +0.25) | + fixed-delta with earnings |

**Strategies** (`/strategies`, after Greeks in the nav) is a read-and-explore page, beginner to intermediate, with no cases. It covers what a hedge is, a protective put, a covered call, a collar, and delta hedging (100 shares, how many one-share calls or puts, and rebalancing as delta changes). Each static hedge has a payoff/P/L sketch, the Black-76 cost, and a short “when people look at it” note, framed as teaching, not advice. An interactive P/L chart and a delta-hedge slider use one illustrative book (spot $100, 30 days, 22% vol, $95 put / $105 call; ATM delta hedge at K = F). Price, Delta, Greeks, and Intro have short notes with “More on Strategies →”. **Payoff chart (readable at 402px)**: a one-line caption over the chart (`strategyCaption`: max loss, max gain if capped, breakeven), a compact legend (`strategy-legend`), y title “P/L per share at expiry, $”, x title “Stock at expiry, $”, fixed ticks every 10. Lines: package thick brass (3px), stock alone grey dashed, put alone white (payoff − premium), short call alone brass dotted. Reference marks: “Put K 95” (white) left of its line and “Call K 105” (brass) right of its line, “Floor −5.68 (max loss)” and “Cap +5.18 (max gain)” dashed lines, a breakeven dot on the zero line labelled below-right (“Breakeven 100.68”), and a brass dot on the package at the expiry you picked (replaces the old vertical gold line). Numbers come from `strategyFloor` / `strategyCap` / `strategyBreakeven` / `legPnl` in `strategies.ts` on the Black-76 book.

**Compare** on Price (free practice only): Pin curve stores the current call and put as a faded, dashed ghost (up to three), labeled by what then differs from the live levers (for example `30d`, `180d`, `r=0%`, `r=5%`), or a short `30d · r=4%` summary if nothing differs or too many things do. Ghosts keep the usual colors (brass call, white put) at reduced opacity, each with a distinct dash. The live curves stay solid and on top. Clear removes them. Compare is disabled, and any pins are cleared, while a case is on, so it cannot give away the target. Hint: “Pin, then change time or rate to see how they relate.” Helpers live in `price-compare.ts`.

## Level progression (case pages)

Rule: each level frees more levers **and** layers a constraint (a range cap, a held combination, or a live story lock) on levers an earlier level already freed. L1/L2 hints stay coarse. Every live case 10000–59999 stays winnable (`case-solvability.ts`, `case-solvable.test.ts`); progression is guarded by `batch-progress.test.ts`.

- **Forward** (pool in `case-constraints.ts`, offset 302; new kind `open` = no story lock): L1 open (1 free lever: days). L2 open (days + rate) or rate shock (rate held, days free). L3 open (days, rate, div) or futures (div only) or rate shock. L4/L5 open only, and **every case needs two or more levers** (`FORWARD_MULTI_LEVER_LEVELS`): `forwardLiveStart` searches a 17-point grid per lever (seed 909) for a start no single lever can bring into the band (`forwardSingleLeverWins` is empty); if none exists the target's rate/div are re-drawn on the grid (seed 911). Bands widened a little at L4/L5 (0.03 / 0.015) so two-lever landings are fair. Rate shock was dropped at L4/L5 because with only two free levers it could not be made multi-lever.
- **Price**: base holds shrink one per level (`PRICE_LEVEL_HELD`: L1 holds spot, days, rate, div; L2 days, rate, div; L3 rate, div; L4 div; L5 none) and the live constraints layer holds on freed levers (L2 earnings holds vol; L3 earnings holds days + vol; L4 rate shock holds rate; L5 futures holds div). Gap: L3 has no layer on spot (L2's lever).
- **Delta, IV, Smile**: not yet audited against this rule (plan: list free levers per level from `*_CASE`, add one held-combination or range-cap kind per level on the previous level's lever where the pool lacks one, keep the 0-unwinnable sweep). Smile keeps its documented one-knob-per-level exception, now ordered as read-the-curve (L1–L2) then sentiment (L3–L5); see **Smile lesson**.

## Hard mode template

Page-agnostic, seeded, deterministic. Code: `src/lib/hard-mode/` (`types.ts`, `path.ts`, `engine.ts`, `use-hard-mode.ts`, one `*-adapter.ts` per page) and `src/components/hard-mode-panel.tsx`. Wired on **Price only** so far. The toggle (`hard-mode-toggle`) shows only at **L4/L5 with a case on**; L1–L3 are untouched. Rejected, do not build: first-move score, lock-on-touch, Type-mode lever pick.

**Adapter contract** (`HardAdapter`): `page`, `caseId`, `level` (4 | 5), `levers` (free levers only: `key, label, min, max, step`, from the page's `SolveSpec`), `start` (live start state, all keys), `read(state)` (the case read), `band(state)` (`{low, high}`), optional `timeKey` (the days lever, for decay), `twistLine(key, value)` (the story event sentence), `formatLever`, `formatRead`. Return `null` below L4. Price: `priceHardAdapter(caseId, labels)` on top of `priceSolveSpec`.

**Mechanics** (`engine.ts`, seed offset **707**):
1. *Lever budget*: `efficientPath` finds the fewest moves (1–3 levers; outer levers on a 25-stop coarse grid, the last scans every stop, ties broken by distance to the band centre). Budget = efficient + 2; with decay, max(that, worst efficient path over every reachable tenor + 2) + 1. A move = one lever changed then idle for 700 ms (`MOVE_SETTLE_MS`); touching another lever commits the pending one. Out of moves → failed, with “Retry from the start”, educational wording, no score. Price budgets measured 3–6.
2. *Ghost run*: after solve or fail, `RunChart` (`hard-ghost`) plots the read after each move: yours brass, one short path white dashed at 0.45 opacity, band shaded. Animation off under reduced motion. No score.
3. *Time decay* (L5, only when days is free): after the first move, −1 day every 12 s (`DECAY_EVERY_MS`), never below a floor of 60% of the start tenor (never zero); paused while the tab is hidden, while the days slider is mid-move, and in Type mode. The budget already covers every reachable tenor.
4. *Constraint twist*: after move 1 or 2 (seeded), the lever just used is locked with a story line, only if the case can still land with the other free levers within the moves left minus one at the current tenor **and** at every tenor the clock can still reach. Never the clock lever. At most one twist.

Type mode: hard mode runs in Slide mode only; Type plays the normal case and the clock is paused (note under the toggle).

**Explainer (reuse on every page)** — `src/lib/hard-mode/explain.ts` + `HardExplainer` in `hard-mode-panel.tsx`. All numbers come from the engine constants (`MOVE_SETTLE_MS`, `HARD_SLACK`, `DECAY_EVERY_MS`, `DECAY_FLOOR_SHARE`) or the live plan (`budget`, `efficient`, `twistAt`, `decay.floor`); never type a number into the text.
- `HARD_TOGGLE_LINE`: one line under the toggle (`hard-mode-line`): optional, off by default, what it adds.
- `HardExplainer` (`hard-explainer`, a `<details>` “How hard mode works”, shown only while hard mode is on, right under the toggle): items from `hardExplainItems(plan, adapter)`: Move budget (what a move is, this case's budget = shortest + slack (+ extra for the clock), running out, Retry), Twist (after move `twistAt`, locks the lever just used, only when still solvable, never the time lever), Clock (only when this case has decay: step, every N s, floor in days and %, pauses in Type / hidden tab / mid-drag), Slide mode only, Ghost run. Open the first time; the open/closed state is remembered in `localStorage` key `hard-mode-explainer-collapsed` (`explainerOpen` / `rememberExplainer`, shared across pages, private-mode safe).
- Counter: `budgetLabel(used, budget)` → “Moves left 3 of 4” (dock `hard-budget`). Clock: “Days left 97 (stops at 59, −1 every 12 s)”. Lock: “Locked by story: <lever>”.
- Twist: `twistMessage(adapter, plan, run)` = the adapter's `twistLine` (story reason + “<lever> is locked at <value>”) + “Why: the story fixed <lever>, the lever you just used… You still have N moves, and the case can still be landed with your other free levers.” Write the adapter's `twistLine` story reasons per lever in the page's voice.

**Wire a new page**: (1) write `src/lib/hard-mode/<page>-adapter.ts` from the page's `*SolveSpec` (free levers, start, read, band; `timeKey` only if days is a free lever); (2) in the route: `hardAvailable = caseOn && level >= 4`, `useHardMode({adapter, enabled, paused: typed, values, apply})`, OR `hardLock(key)` into each slider's `disabled`, put `HardStatusLine` in the chart dock and `HardPanel` after it, `HardModeToggle` after Slide/Type and `HardExplainer` right under it while hard mode is on; (3) tests and screenshots below.

**Test checklist**: adapter null below L4; sweep L4/L5 cases: plan exists, budget ≥ efficient + 2, the path lands and stays in travel; decay: every reachable tenor lands within budget − 1, floor > 0, `decayTick` stops at the floor; `commitMove` counts, solves, fails at budget, ignores moves after the end, retry is fresh; twist fires somewhere, never on the clock lever, case stays solvable; plans deterministic; source checks (Type pauses, hidden tab skips, reduced-motion ghost); explainer items use the constants and this case's plan (budget arithmetic adds up), no clock item without decay, budget label, twist message names the lever and why, localStorage open/collapsed. See `src/lib/hard-mode/hard-mode.test.ts`. WebKit: `scripts/price-hard-mode-mobile.mjs` (explainer open/collapsed + remembered, budget, twist, ghost, decay shots).

**Ready-to-paste prompt** for a future agent:

> Apply the Hard mode template in AGENTS.md (“Hard mode template”) to the <Forward | Delta | IV | Smile> page. Write `src/lib/hard-mode/<page>-adapter.ts` from `<page>SolveSpec` in `case-solvable.ts` (free levers only; `timeKey` only if days is a free lever; twist lines in the page's story voice, educational, no advice). Wire it in `src/routes/<route>.tsx` exactly as Price does (toggle only at L4/L5 with a case on; Slide mode only; `paused: typed`; `hardLock` on slider `disabled`; `HardStatusLine` in the dock, `HardPanel` after it, `HardExplainer` under the toggle; reuse `explain.ts` text, do not write new explainer copy with numbers in it). Do not change L1–L3, the engine rules, or Price. Add the checklist tests for this page to `src/lib/hard-mode/hard-mode.test.ts` (sweep L4/L5, decay, twist, determinism), copy `scripts/price-hard-mode-mobile.mjs` for this page and take WebKit 402×874 screenshots of budget, twist, ghost run and (if days is free at L5) time decay. Keep 0 unwinnable. Update this section's “Wired on” list.

## Greeks cases

**Header under “One strike / Greeks”** (`GREEKS_HEADER` in `equations.ts`, rendered by `PageShell` with `formula` as parts that each stay on one line, plus `formulaNote`): “ΔS = ∂C/∂S · Γ = ∂²C/∂S² · ν = ∂C/∂σ ÷ 100 · Θ = −∂C/∂T ÷ 365”, then one small line defining C, K, S, T, σ = σ(K) (smile vol at the strike, held fixed: sticky strike) and the readout units (per $1, per vol point, per calendar day). It replaced put-call parity (“C − P = e^(−rT)·(F − K)”), a leftover from Probe that did not describe what the page reads or what the cases target and left its symbols undefined. These definitions are exactly what `greeksAt` returns and what `greeks.test.ts` checks by finite differences. The page's equations list now opens with the smile vol at the strike (`σ = σATM + α·k + β·k²`, `k = ln(K/F)`); parity stays in the list after the prices.

**Pinned target** (`DockTarget` in `desk-ui.tsx`, helpers in `dock-target.ts`): with a case on, the chart dock shows one line, `greeks-dock-target`: “Target Call Δ 0.650…0.710 · now 0.720↓” (single target) or both targets at L5 (“Call Δ 0.247…0.271 · 0.009↑ | Call Θ/day …”), short names from `GREEK_SHORT`, ✓ inside / ↑ / ↓ which way to move, full sentence in the aria-label. It stays on screen while you scroll the levers (dock is sticky) and fits one line at 402px. Book does the same (`book-dock-target`): vega-limit cases show the vega (and delta) bands; answer cases show “band hidden” and never the band or a direction (✓ only after a checked answer lands). `npm run test:dock-target`.

`src/lib/greeks-cases.ts`, wired in `src/routes/greeks.tsx`. Seeds `caseNumber × 1000 + 6` (target) and `+ 106` (start). Store: `greeksCase` (default 10106), `rerollGreeks`, `setGreeksCase`, `applyGreeksLevers`; the case key is `caseOn.greeks` (was `probe`).

- Held: spot 100, rate 4%, yield 1.5%, β 0.35 always; days 45, ATM vol 22%, α −0.45 until freed (`GREEKS_HELD`). A case writes these into the shared store (as Price does with spot).
- Levers and steps (`GREEKS_LEVER_TRAVEL`): reader strike K/F 80–120% step 0.5, days 7–180 step 1, ATM vol 10–50% step 0.5, α −0.9–0 step 0.01. With a case on, snap starts **off** so the reader moves on its 0.5% stops.
- Levels (`GREEKS_FREE`, one more lever each level, then a constraint): L1 call or put Δ, strike only. L2 vega, + days. L3 call or put Θ per day, + ATM vol. L4 Γ, + α. L5 two rows: a call or put Δ that must hold **and** one of Γ, vega, call Θ (all four levers).
- Bands (`GREEKS_TOLERANCE`): Δ absolute 0.03 → 0.012; the others a share of the target, 8% → 4%, with small floors. Tighten every level.
- Numbers: `greekAt` is `greeksAt` at σ(K) off the smile, the same math as the readout panel (tested equal). Spot delta, vega per vol point, theta per calendar day.
- Solvable by construction: the target is the Greek at a seeded witness on the slider grid; `greeks-cases.test.ts` sweeps all 50,000 numbers (witness on grid and inside, held levers at `GREEKS_HELD`, start on grid and outside): 0 unwinnable.
- Type mode: fields for the free levers (α uses the text keyboard, `TypeField.signed`), held list (Spot, Rate, Yield, held Tenor/Vol/α, β), steps from `greeksTypeSteps` (no target, no answer). Not yet in `case-solvability.ts` / `case-solvable.ts` or the `smirk-cases/1` format, and no hard mode.

## Book

`src/lib/book-cases.ts`, `src/routes/book.tsx`. Last page in the nav (after Strategies). Seeds `caseNumber × 1000 + 7` (case) and `+ 107` (start). Store: `bookCase` (default 10204), `rerollBook`, `setBookCase`. Case-only: no Case switch, no presets. Clients and numbers are illustrative; every answer is computed from `quoteAt` / `greeksAt` with one flat vol per case (no smile). Contract multiplier 100 (`CONTRACT_MULTIPLIER`). Framing: “For teaching, not advice.”

- Kinds by level (`BOOK_KINDS`): L1 hedge (short calls, spot 100, 30 days, rate 4, yield 1.5); L2 hedge (calls or puts), event vega; L3 hedge (long or short), event vega, P&L explain; L4 P&L explain, rebalance, vega limit; L5 rebalance, vega limit with a delta row, P&L explain with bigger moves (4–10%).
  - **Hedge sizing**: shares to trade = −sign × n × 100 × spot Δ (+ buy, − sell).
  - **Event vega**: the book is long; estimate = n × 100 × vega × (−drop points). After inside, the card shows the Black-76 reprice at the lower vol and the gap.
  - **P&L explain**: n × 100 × (Δ·dS + ½Γ·dS² + Θ·dt), sign by long/short. After inside, the card shows the Black-76 reprice (spot moved, days passed) and the unexplained part.
  - **Rebalance**: hedge held = round(−book delta) at the old spot; answer = −book delta at the new spot − hedge held (Black-76 exact). After inside, the gamma first guess −sign·n·100·Γ·dS is shown next to it.
  - **Vega limit**: two levers, strike 80–120% of spot and days 7–365 (step 1). Band [cap × (1 − share), cap], share 6% at L4, 5% at L5; the cap is set to the cent so a seeded witness sits mid-band (witness re-drawn if its vega is under $0.03 per share). L5 adds a book-delta band in whole shares.
- Answer cases: Slide is a slider with −big/−1/+1/+big buttons and a **Check** button; Type is one field (text keyboard, accepts “−”). The band is hidden (`hideBand` row on `CaseMark`) until inside, then the reveal panel shows the computed numbers. Feedback is coarse on every level.
- Answer bands (`BOOK_TOLERANCE`): share 5% → 3% of the answer, floor 3 → 1.5 (shares are at least 1). Answers that round to almost nothing are re-drawn nearer the money.
- Chart (`compact="tight"`, no tooltip so it cannot read out the answer): book value vs spot with the delta tangent (hedge, P&L, rebalance; P&L adds the later curve faint), book value vs vol with the vega tangent (event), trade vega vs strike with the allowed strip (vega limit). Calls brass, puts white.
- Tests: `book-cases.test.ts` checks every formula against `black76.ts` and sweeps all 50,000 numbers (witness on the grid and inside, band at least one step, start outside): 0 unwinnable. Not yet in `case-solvability.ts` / `case-solvable.ts`, `smirk-cases/1`, or hard mode.

## Case files (`smirk-cases/1`)

`src/lib/case-schema.ts`: a file is `{ schema: "smirk-cases/1", cases: CaseRecord[] }`. Pages in the format: `forward`, `price`, `delta`, `smile` (not IV, Greeks or Book). Origin is `synthetic` or `real`. Inputs use the app’s units. The target must match what the app computes. The Delta target key is `strikeOverForward` (K/F of the asked delta’s strike; the ask comes from the case number via `deltaAsk`, so no input key was added; the default without a case number is the 25Δ put).

```bash
node --experimental-strip-types scripts/make-cases.mts <forward|price|delta|smile> <1-5> <count> [firstSeed]
node --experimental-strip-types scripts/validate-cases.mts cases.json
```

The running app still regenerates every case from its number; it has no import path for a real-case file yet. See `docs/case-mining-synthetic.md` and `docs/case-mining-real.md`. That import path is **UNCONFIRMED** until built.

## Conventions

- Do not invent precision or market numbers. Compute from `black76.ts` (or the page’s own helpers). Label teaching presets as illustrative.
- Ranges only widen as the level rises; bands only tighten. A harder level does not re-hold a lever an easier one freed. Exception: the live Smile lesson, which frees one knob at a time (see **Smile lesson**).
- Terms in nav order (soft rule): learners go Intro, Forward, Price, Delta, IV, Smile, Greeks, Strategies, Book, then back and forth. A page uses only terms taught earlier or defines them in place, and gives a one-line refresher, labelled “(from Forward)” etc., when an earlier term comes back. Forward owns spot, tenor (time left until expiry; a 3-month tenor ends in 3 months), r and q, carry, and strike. Price owns vol (σ) and moneyness. Delta refreshes tenor and vol and gives skew (α) a one-liner before Smile. Stories and case text say “time to expiry”. Delta’s goal reads: the put (or call) with the asked delta, e.g. Δ −0.30, has to sit in the band, written as K/F (strike as a percent of the forward). Price owns **fee (premium)**: the first line of the Price case card is “The fee (premium) is what the option buyer pays up front for the right.”, and the Guide has a “Fee (premium)” term. Wherever the “Breakeven (K + fee)” target appears (L3+ breakeven constraint), the constraint line adds “Breakeven = strike + fee for a call (strike − fee for a put): the price at expiry where the buyer’s payoff just covers the fee.”
- Every symbol in a page equation has a definition in `equations.ts` (“where”). α and β are slope and curvature; they are not \(\ln(K/F)\).
- Each teaching page has “How to read the graph” (purpose, graph steps, definitions) and an Equations block at the **bottom**, not next to the chart. Intro has Definitions only.
- Help: “Stuck? Definitions & equations ↓” under the title; a floating `?` (bottom-right, safe-area) opens a short menu — How to read the graph, Definitions, Equations, and Deeper notes when that section exists. Jumps use `jumpToSection` in `src/lib/help-jump.ts`: they scroll the document so the target sits just under the sticky nav, which also unsticks the phone `ChartDock`. (WebKit `scrollIntoView` plus a nav-only `scroll-margin` was stopping short, leaving the heading mid-screen under the chart.) After a jump, Back returns to the prior scroll position. The button hides while those sections are in view (`HelpJump` / `StuckLink` in `desk-ui.tsx`). `npm run test:help-jump` taps each item in WebKit at 402×874.
- Black-76: Price, Delta, IV, Smile, and Greeks all include the one-line definition from `BLACK76_ONE_LINER`. The Black–Scholes contrast and a live d1 walk-through live only in the Greeks page’s collapsible **Deeper notes**. Price, Delta, IV, and Smile link there with “Go deeper on Greeks →”. Price also has a Black-76 link under the price readout that jumps to the in-page definition (`#def-black-76`); that definition and the readout row also link to the Greeks page’s Deeper notes. the Greeks page’s Deeper notes also have a special note, “ATM delta ≈ 0.51 is not a 51% chance”: at K = F, N(d1) > 0.5 while the ITM chance N(d2) < 0.5; rates and dividends matter only if ATM means K = S. The Delta page points to that note from the 50Δ / ATM snap.
- Phone layout targets an iPhone 17-sized viewport (402×874 in the Playwright smokes). `ChartDock` is sticky under the nav on small screens (`top: calc(3.75rem + env(safe-area-inset-top))`, height `38svh`, or `32svh` when `ChartFrame` is `compact` on Delta and Greeks, or `18svh` / max 11rem for `compact="tight"` on Price) and static on `md+`.
- Touch targets use `min-h-11`. Do not overflow horizontally at 402px.
- Moneyness lives primarily on Price (`#def-moneyness`): ATM vs ITM vs OTM vs the forward (some desks use S); put-call parity in Black-76 form \(C-P=e^{-rT}(F-K)\) with a dollar example computed from the identity; intrinsic vs time value; deep / near-the-money as a teaching rule of thumb; moneyness as \(K/F\) and \(k=\ln(K/F)\). Intro has a short vocab sentence plus a link. Other pages have a one-liner and “More on Price →”. Delta as a moneyness proxy is explained on Delta and later pages only.
- Put price, payoff, and delta curves are `--color-put` (`#ffffff`). Calls stay brass. When a view is put-focused (parity cases, put presets), the inspection line is white too.

## Cost rules: avoid repeated rebuilds

- Batch several user asks into one change set, with one build and one push. If the user says more is coming, wait.
- While iterating, run only the tests for the files you touched. Run the full test suite once, right before pushing.
- Run the full case-solvability scan (cases 10000–59999, all pages, slider and Type) only when case, constraint, or pricing logic changed. Never run it for copy or styling edits.
- Take screenshots only for visual changes, and only of the pages that actually changed.
- Never rebuild just to re-verify something that already passed.
- Docs-only changes need no build, tests, or screenshots.

## Deploy

`.github/workflows/pages.yml` runs on push to `main` (and `workflow_dispatch`): Node 24, `npm ci`, `npm run build:pages`, upload `dist/client`, `actions/deploy-pages`.

Current push path (box agent, sole pusher): `git fetch`, then `git push origin HEAD:main` from the box clone; never force-push. Older path, kept for reference: finish the work and the tests in the isolated box; `git bundle` the branch; copy the bundle onto the maintainer’s machine; there, `git fetch` the bundle into a local branch, `git merge --ff-only` onto `main`, and `git push origin main` (GitHub credentials as already set up on that machine). Then watch the Pages workflow. Do not force-push. Do not amend a commit that is already on `main`.

## Caveats

- **UNCONFIRMED** on a real iPhone Safari. Phone claims come from an iPhone-sized Playwright viewport, not a physical device.
- With Case on, a chart can start partly below the fold until the student scrolls to the levers; `ChartDock` then keeps it in view. Same layout on the case pages.
- Vite HMR has flaked in smokes with “Importing a module script failed.”
- The App Builder tree (`src/lib/app-data`, `auth`, `db`, etc.) is still in the repo. The teaching pages do not require sign-in.
- `docs/case-constraints.md` still reads as an implementation brief in places (“Implement Price first…”). Trust the TypeScript sources over stale sentences in that doc or in comments (for example the header in `case-starts.ts` still says “offset 5 stays free”; `START_OFFSET.iv` is 105).
