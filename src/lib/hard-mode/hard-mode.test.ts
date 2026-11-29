import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  commitMove,
  decayTenors,
  decayTick,
  ghostRun,
  hardRules,
  planRun,
  rng,
  startRun,
  type HardPlan,
  type HardRun,
} from "./engine.ts";
import { efficientPath, inside, pathReads, stops } from "./path.ts";
import { priceHardAdapter } from "./price-adapter.ts";
import type { HardAdapter, HardState } from "./types.ts";

const L4 = Array.from({ length: 60 }, (_, i) => 40000 + i * 13);
const L5 = Array.from({ length: 60 }, (_, i) => 50000 + i * 13);
const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const plans = new Map<number, { a: HardAdapter; p: HardPlan }>();
function get(id: number) {
  if (!plans.has(id)) {
    const a = priceHardAdapter(id)!;
    plans.set(id, { a, p: planRun(a)! });
  }
  return plans.get(id)!;
}

test("hard mode is offered only at L4/L5 (adapter null below)", () => {
  for (const id of [10001, 20002, 30008]) assert.equal(priceHardAdapter(id), null);
  for (const id of [40000, 50000]) assert.ok(priceHardAdapter(id));
  assert.match(src("../../routes/price.tsx"), /const hardAvailable = caseOn && level >= 4;/);
});

test("solvability sweep, hard mode on Price: every L4/L5 case plans an efficient path plus slack", () => {
  for (const id of [...L4, ...L5]) {
    const { a, p } = get(id);
    assert.ok(p, `case ${id} plans`);
    assert.ok(p.efficient >= 1, `case ${id} starts outside`);
    assert.ok(p.budget >= p.efficient + 2, `case ${id} budget ${p.budget} vs eff ${p.efficient}`);
    const reads = pathReads(a, a.start, p.path);
    let s: HardState = { ...a.start };
    for (const m of p.path) s = { ...s, [m.key]: m.value };
    assert.ok(inside(a, s), `case ${id} efficient path lands (${reads.at(-1)})`);
    for (const m of p.path) {
      const lever = a.levers.find((l) => l.key === m.key)!;
      assert.ok(
        m.value >= lever.min - 1e-9 && m.value <= lever.max + 1e-9,
        `case ${id} move in travel`,
      );
    }
  }
});

test("time decay: L5 only, floor above zero, every reachable tenor still lands with a spare move", () => {
  for (const id of L4) assert.equal(get(id).p.decay, null);
  let withDecay = 0;
  for (const id of L5) {
    const { a, p } = get(id);
    if (!a.levers.some((l) => l.key === "days")) {
      assert.equal(p.decay, null);
      continue;
    }
    withDecay += 1;
    assert.ok(p.decay && p.decay.floor > 0 && p.decay.floor < a.start.days!, `case ${id} floor`);
    for (const d of decayTenors(a.start.days!, p.decay!.floor)) {
      const path = efficientPath(a, { ...a.start, days: d });
      assert.ok(path && path.length <= p.budget - 1, `case ${id} at ${d}d`);
    }
  }
  assert.ok(withDecay > 0, "some L5 cases free the tenor");
});

test("decayTick steps one day and never passes the floor", () => {
  const { a, p } = get(50004);
  assert.ok(p.decay);
  let run: HardRun = startRun(a);
  let state: HardState = { ...a.start, vol: 15 };
  let ticks = 0;
  for (;;) {
    const next = decayTick(a, p, run, state);
    if (!next) break;
    assert.equal(next.state.days, state.days! - 1);
    run = next.run;
    state = next.state;
    ticks += 1;
    if (run.status !== "running") break;
  }
  assert.ok(state.days! >= p.decay!.floor && state.days! > 0);
  assert.ok(ticks > 0);
});

test("commitMove counts moves, solves inside, fails at budget, retry is a fresh run", () => {
  const { a, p } = get(40000);
  const lever = a.levers[0]!;
  const miss = stops(lever).find(
    (v) => !inside(a, { ...a.start, [lever.key]: v }) && v !== a.start[lever.key],
  )!;
  let run = startRun(a);
  assert.equal(run.status, "running");
  const other = a.levers.find((l) => l.key !== lever.key);
  for (let i = 0; i < p.budget; i++) {
    // Alternate between two non-landing values so the twist (if it locks a lever) does not stall the loop.
    const key = run.locked.includes(lever.key) && other ? other.key : lever.key;
    const lv = a.levers.find((l) => l.key === key)!;
    const v = stops(lv).find(
      (x) =>
        !inside(a, { ...run.trail.at(-1)!.state, [key]: x }) && x !== run.trail.at(-1)!.state[key],
    );
    run = commitMove(a, p, run, key, { ...run.trail.at(-1)!.state, [key]: v ?? miss });
  }
  assert.equal(run.status, "failed");
  assert.equal(run.used, p.budget);
  assert.equal(commitMove(a, p, run, lever.key, a.start).used, p.budget, "no moves after the end");
  const fresh = startRun(a);
  assert.equal(fresh.used, 0);
  let solved = fresh;
  let s: HardState = { ...a.start };
  for (const m of p.path) {
    s = { ...s, [m.key]: m.value };
    solved = commitMove(a, p, solved, m.key, s);
  }
  assert.equal(solved.status, "solved");
  assert.equal(solved.used, p.efficient);
  const g = ghostRun(a, p, solved);
  assert.equal(g.ghost.length, p.efficient + 1);
  assert.equal(g.yours.length, p.efficient + 1);
});

test("twist fires only when the case stays solvable, never on the clock lever", () => {
  let fired = 0;
  for (const id of [...L4, ...L5]) {
    const { a, p } = get(id);
    const r = rng(id * 31 + 5);
    for (let trial = 0; trial < 3; trial++) {
      let run = startRun(a);
      while (run.status === "running" && run.used < p.budget - 1) {
        const free = a.levers.filter((l) => !run.locked.includes(l.key));
        const lever = free[Math.floor(r() * free.length)]!;
        const st = stops(lever);
        const cur = run.trail.at(-1)!.state;
        const v = st[Math.floor(r() * st.length)]!;
        if (v === cur[lever.key]) continue;
        const before = run;
        run = commitMove(a, p, run, lever.key, { ...cur, [lever.key]: v });
        if (run.twist && !before.twist) {
          fired += 1;
          assert.notEqual(run.twist.key, p.decay?.key, "clock lever never locked");
          assert.ok(run.used >= p.twistAt);
          const after = efficientPath(a, run.trail.at(-1)!.state, run.locked);
          assert.ok(
            after && after.length >= 1 && after.length <= p.budget - run.used - 1,
            `case ${id} stays solvable`,
          );
        }
      }
    }
  }
  assert.ok(fired > 0, "the twist fires somewhere in the sweep");
});

test("demo case 50004: vol move then twist locks vol, spot still lands", () => {
  const { a, p } = get(50004);
  const run = commitMove(a, p, startRun(a), "vol", { ...a.start, vol: 15 });
  assert.deepEqual(run.locked, ["vol"]);
  assert.match(run.twist!.line, /locked/);
});

test("plans are deterministic and rules follow the level", () => {
  for (const id of [40007, 50014]) {
    const a = priceHardAdapter(id)!;
    assert.deepEqual(planRun(a), planRun(priceHardAdapter(id)!));
    assert.equal(hardRules(a).slack, 2);
  }
});

test("hard mode pauses in Type mode, skips hidden tabs, and the ghost respects reduced motion", () => {
  assert.match(src("../../routes/price.tsx"), /paused: typed/);
  const hook = src("./use-hard-mode.ts");
  assert.match(hook, /visibilityState === "hidden"/);
  assert.match(hook, /paused/);
  const panel = src("../../components/hard-mode-panel.tsx");
  assert.match(panel, /prefers-reduced-motion: reduce/);
  assert.match(panel, /isAnimationActive=\{!reduced\}/);
  assert.match(panel, /Hard mode runs in Slide mode/);
  assert.doesNotMatch(panel, /Score:/);
});

test("explainer text uses the engine constants and this case's plan", async () => {
  const ex = await import("./explain.ts");
  const eng = await import("./engine.ts");
  const { a, p } = get(50004);
  const items = ex.hardExplainItems(p, a);
  const by = (id: string) => items.find((i) => i.id === id)!.text;
  assert.deepEqual(
    items.map((i) => i.id),
    ["budget", "twist", "clock", "slide", "ghost"],
  );
  assert.match(by("budget"), new RegExp(`leave it for ${eng.MOVE_SETTLE_MS / 1000} s`));
  assert.match(by("budget"), new RegExp(`gives you ${p.budget} moves`));
  assert.match(by("budget"), new RegExp(`takes ${p.efficient} move`));
  assert.match(by("budget"), new RegExp(`plus ${eng.HARD_SLACK} spare`));
  assert.match(by("budget"), /Retry/);
  assert.match(by("twist"), new RegExp(`After move ${p.twistAt}`));
  assert.match(by("twist"), /never makes the case impossible/);
  assert.match(by("clock"), new RegExp(`every ${eng.DECAY_EVERY_MS / 1000} s`));
  assert.match(
    by("clock"),
    new RegExp(
      `stops at ${p.decay!.floor} days \\(${eng.DECAY_FLOOR_SHARE * 100}% of the start\\)`,
    ),
  );
  assert.match(by("clock"), /Type mode/);
  assert.match(by("clock"), /hidden/);
  // Budget arithmetic in the text adds up.
  const extra = Number(by("budget").match(/plus (\d+) more/)?.[1] ?? 0);
  assert.equal(p.efficient + eng.HARD_SLACK + extra, p.budget);
  // L4 has no clock item.
  const l4 = get(40000);
  assert.ok(!ex.hardExplainItems(l4.p, l4.a).some((i) => i.id === "clock"));
  // No plan yet: generic but still from constants.
  const generic = ex.hardExplainItems(null, null);
  assert.match(
    generic.find((i) => i.id === "clock")!.text,
    new RegExp(`${eng.DECAY_EVERY_MS / 1000} s`),
  );
  assert.match(ex.HARD_TOGGLE_LINE, /Optional/);
});

test("budget label and twist message are self-explanatory", async () => {
  const ex = await import("./explain.ts");
  assert.equal(ex.budgetLabel(1, 5), "Moves left 4 of 5");
  assert.equal(ex.budgetLabel(7, 5), "Moves left 0 of 5");
  const a = priceHardAdapter(50004, { vol: "Corn implied vol" })!;
  const p = planRun(a)!;
  const run = commitMove(a, p, startRun(a), "vol", { ...a.start, vol: 15 });
  const msg = ex.twistMessage(a, p, run)!;
  assert.match(msg, /Corn implied vol is locked at 15\.0%/);
  assert.match(
    msg,
    /Why: the story fixed Corn implied vol, the lever you just used, so it is now locked/,
  );
  assert.match(msg, new RegExp(`You still have ${p.budget - 1} moves`));
  assert.equal(ex.twistMessage(a, p, startRun(a)), null);
});

test("explainer is open the first time and remembers being collapsed", async () => {
  const ex = await import("./explain.ts");
  const mem = new Map<string, string>();
  const store = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
  };
  assert.equal(ex.explainerOpen(store), true);
  ex.rememberExplainer(store, false);
  assert.equal(ex.explainerOpen(store), false);
  ex.rememberExplainer(store, true);
  assert.equal(ex.explainerOpen(store), true);
  const broken = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  assert.equal(ex.explainerOpen(broken), true);
  assert.doesNotThrow(() => ex.rememberExplainer(broken, false));
  assert.equal(ex.explainerOpen(null), true);
  const panel = src("../../components/hard-mode-panel.tsx");
  assert.match(panel, /data-testid="hard-explainer"/);
  assert.match(panel, /How hard mode works/);
  assert.match(
    src("../../routes/price.tsx"),
    /<HardExplainer hard=\{hard\} adapter=\{hardAdapter\} \/>/,
  );
});
