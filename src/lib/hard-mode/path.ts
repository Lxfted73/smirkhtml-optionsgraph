import type { HardAdapter, HardLever, HardMove, HardState } from "./types.ts";

/** Slider stops: min, min + step, …, max. */
export function stops(lever: HardLever): number[] {
  const out: number[] = [];
  const n = Math.floor((lever.max - lever.min) / lever.step + 1e-9);
  for (let i = 0; i <= n; i++) out.push(Number((lever.min + i * lever.step).toFixed(6)));
  if (out[out.length - 1]! < lever.max - 1e-9) out.push(lever.max);
  return out;
}

/** About `count` evenly spaced stops (both ends included). */
function coarse(lever: HardLever, count: number): number[] {
  const all = stops(lever);
  if (all.length <= count) return all;
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(all[Math.round((i * (all.length - 1)) / (count - 1))]!);
  return out;
}

export function inside(adapter: HardAdapter, state: HardState): boolean {
  const v = adapter.read(state);
  const { low, high } = adapter.band(state);
  return Number.isFinite(v) && v >= low && v <= high;
}

/** Distance from the band centre, used to land paths near the middle rather than on an edge. */
function offCentre(adapter: HardAdapter, state: HardState): number {
  const { low, high } = adapter.band(state);
  return Math.abs(adapter.read(state) - (low + high) / 2);
}

/**
 * The fewest committed moves (one lever set to one slider stop each) that land the band from `from`,
 * with `locked` levers unusable. Exhaustive for one lever; for two and three levers the earlier levers
 * walk a coarse grid (25 stops) and the last one scans every stop. The move count it returns is the
 * smallest found; a coarse grid can only overestimate it, which only adds budget, never removes it.
 * Among paths of that length it keeps the one landing nearest the band centre.
 * Returns null when nothing within `maxMoves` lands.
 */
export function efficientPath(
  adapter: HardAdapter,
  from: HardState,
  locked: readonly string[] = [],
  maxMoves = 3,
): HardMove[] | null {
  if (inside(adapter, from)) return [];
  const levers = adapter.levers.filter((l) => !locked.includes(l.key));
  const grids = new Map(levers.map((l) => [l.key, stops(l)]));
  const coarseGrids = new Map(levers.map((l) => [l.key, coarse(l, 25)]));
  let best: { moves: HardMove[]; off: number } | null = null;

  const consider = (moves: HardMove[], state: HardState) => {
    const off = offCentre(adapter, state);
    if (!best || off < best.off) best = { moves: moves.map((m) => ({ ...m })), off };
  };

  const subsets = (k: number): HardLever[][] => {
    const out: HardLever[][] = [];
    const walk = (i: number, acc: HardLever[]) => {
      if (acc.length === k) return void out.push([...acc]);
      for (let j = i; j < levers.length; j++) walk(j + 1, [...acc, levers[j]!]);
    };
    walk(0, []);
    return out;
  };

  for (let k = 1; k <= Math.min(maxMoves, levers.length); k++) {
    for (const set of subsets(k)) {
      const outer = set.slice(0, -1);
      const last = set[set.length - 1]!;
      const walk = (i: number, state: HardState, moves: HardMove[]) => {
        if (i === outer.length) {
          for (const v of grids.get(last.key)!) {
            if (Math.abs(v - from[last.key]!) < 1e-9) continue;
            const s = { ...state, [last.key]: v };
            if (inside(adapter, s)) consider([...moves, { key: last.key, value: v }], s);
          }
          return;
        }
        const lever = outer[i]!;
        for (const v of coarseGrids.get(lever.key)!) {
          if (Math.abs(v - from[lever.key]!) < 1e-9) continue;
          walk(i + 1, { ...state, [lever.key]: v }, [...moves, { key: lever.key, value: v }]);
        }
      };
      walk(0, { ...from }, []);
    }
    if (best) return (best as { moves: HardMove[] }).moves;
  }
  return null;
}

/** The read after each move of a path, starting with the read at `from`. */
export function pathReads(adapter: HardAdapter, from: HardState, moves: HardMove[]): number[] {
  const out = [adapter.read(from)];
  let s = { ...from };
  for (const m of moves) {
    s = { ...s, [m.key]: m.value };
    out.push(adapter.read(s));
  }
  return out;
}
