/**
 * Story-driven shapes for Smile free practice. Illustrative teaching values, not market data.
 * Each sets ATM vol, α and β together; days are left alone.
 */
export type SmileShapePreset = {
  id: "calm" | "smirk" | "crash" | "drought" | "event";
  name: string;
  atmPct: number;
  slope: number;
  convexity: number;
  note: string;
};

export const SMILE_SHAPES: readonly SmileShapePreset[] = [
  { id: "calm", name: "Calm (flat)", atmPct: 15, slope: 0, convexity: 0, note: "Nothing expected: one vol for every strike." },
  { id: "smirk", name: "Everyday equity", atmPct: 22, slope: -0.45, convexity: 0.35, note: "A mild tilt toward puts, the usual stock shape." },
  { id: "crash", name: "Crash fear", atmPct: 38, slope: -0.9, convexity: 0.8, note: "Panic: the level jumps and downside puts get much richer." },
  { id: "drought", name: "Drought scare", atmPct: 30, slope: 0.35, convexity: 0.4, note: "A crop price spike is feared, so upside calls get richer." },
  { id: "event", name: "Earnings event", atmPct: 40, slope: -0.15, convexity: 2.2, note: "A big move either way: both wings bend up." },
];
