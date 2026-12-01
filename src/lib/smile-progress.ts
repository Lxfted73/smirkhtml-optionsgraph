/**
 * Goal progress for Smile cases: stacked curves, a target/you marker at the tracked strike,
 * and a live distance line (now → target, pts away, closer/farther than the start).
 * Educational only; no trading advice.
 */
import { smileCurveIv, type SmileCurveParams } from "./smile-compare.ts";
import {
  SMILE_ASK_LABEL,
  smileWingReads,
  type SmileAsk,
  type SmileLesson,
  type SmileWingReads,
} from "./smile-lesson.ts";

export type SmileStage = "read" | "sentiment";

/** L1–L2: read the current curve (level, then a strike's vol). L3–L5: read the sentiment in the shape. */
export function smileStage(level: 1 | 2 | 3 | 4 | 5): SmileStage {
  return level <= 2 ? "read" : "sentiment";
}

export const SMILE_STAGE_LINE: Record<SmileStage, string> = {
  read: "Reading the curve: the level, then the vol at a named strike.",
  sentiment: "Reading the sentiment in the shape: skew (puts vs calls) and curvature (both wings).",
};

const UNITS: Record<SmileAsk, string> = {
  atm: "percent",
  putVol: "percent",
  putOver: "vol points",
  rr: "vol points (25Δ put vol minus 25Δ call vol)",
  bf: "vol points (average of the 25Δ wings, minus ATM)",
};

/**
 * Why this case's goal is worth figuring out, plus the exact value tracked and its units.
 * Desk/learning reason only; CaseMark appends “For teaching, not advice.”
 */
export function smileGoalWhy(level: 1 | 2 | 3 | 4 | 5, rows: readonly SmileAsk[]): string {
  const tracked = rows.map((k) => `${SMILE_ASK_LABEL[k]} (in ${UNITS[k]})`).join(", then ");
  const why =
    level === 1
      ? "A desk first reads the ATM vol: that is the level the market is pricing now, before anyone talks about the shape."
      : level === 2
        ? "Next you read the vol sitting at a named strike (the 25Δ put). That is what the market is quoting there, on this curve, not a forecast."
        : level === 3
          ? "The butterfly says whether both wings are bid over ATM: that is one way to read tail or event fear in the shape, not a forecast."
          : level === 4
            ? "Risk reversal is the tilt (puts bid vs calls bid). Together with the butterfly you are reading the sentiment in the shape, not a forecast."
            : "You now put the level and the shape together: ATM vol, the tilt (risk reversal) and the wing bend (butterfly).";
  return `Why this goal. ${why} Tracked: ${tracked}.`;
}

export function formatSmileValue(ask: SmileAsk, value: number): string {
  const v = value * 100;
  if (ask === "atm" || ask === "putVol") return `${v.toFixed(2)}%`;
  return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)} pts`;
}

export type SmileProgress = {
  ask: SmileAsk;
  label: string;
  now: number;
  target: number;
  start: number;
  nowText: string;
  targetText: string;
  /** Absolute distance now, in vol points (×100). */
  ptsAway: number;
  startPtsAway: number;
  trend: "closer" | "farther" | "same" | "inside";
  line: string;
};

/** Live distance of one tracked row versus the start of the case. `now` is null while a Type guess is pending. */
export function smileProgress(
  ask: SmileAsk,
  now: number | null,
  target: { target: number; low: number; high: number },
  start: number,
): SmileProgress {
  const nowText = now == null || !Number.isFinite(now) ? "—" : formatSmileValue(ask, now);
  const targetText = formatSmileValue(ask, target.target);
  const startPtsAway = Math.abs(start - target.target) * 100;
  if (now == null || !Number.isFinite(now)) {
    return {
      ask,
      label: SMILE_ASK_LABEL[ask],
      now: target.target,
      target: target.target,
      start,
      nowText,
      targetText,
      ptsAway: startPtsAway,
      startPtsAway,
      trend: "same",
      line: `${SMILE_ASK_LABEL[ask]}: now —, target ${targetText}.`,
    };
  }
  const inside = now >= target.low && now <= target.high;
  const ptsAway = Math.abs(now - target.target) * 100;
  const trend: SmileProgress["trend"] = inside
    ? "inside"
    : ptsAway < startPtsAway - 0.005
      ? "closer"
      : ptsAway > startPtsAway + 0.005
        ? "farther"
        : "same";
  const trendWord = trend === "inside" ? "inside" : trend === "same" ? "same as start" : trend;
  const line = inside
    ? `${SMILE_ASK_LABEL[ask]}: now ${nowText} → target ${targetText}, inside.`
    : `${SMILE_ASK_LABEL[ask]}: now ${nowText} → target ${targetText}, ${ptsAway.toFixed(2)} pts away, ${trendWord}.`;
  return {
    ask,
    label: SMILE_ASK_LABEL[ask],
    now,
    target: target.target,
    start,
    nowText,
    targetText,
    ptsAway,
    startPtsAway,
    trend,
    line,
  };
}

export type SmileStackCurve = {
  id: "target" | "calm" | "start";
  label: string;
  params: SmileCurveParams;
  iv: number[];
  stroke: string;
  opacity: number;
  dash: string;
  width: number;
};

/**
 * Curves stacked under the live smile while a case is on: the target, and a reference.
 * L1 (flat): the start curve, labelled “where you began”. L2+: a calm flat line at this case's ATM,
 * so the target's tilt or bend can be seen against a curve with the same level and no sentiment.
 */
export function smileCaseStacks(lesson: SmileLesson, start: SmileCurveParams): SmileStackCurve[] {
  const target: SmileStackCurve = {
    id: "target",
    label: "Target",
    params: lesson.answer,
    iv: smileCurveIv(lesson.answer),
    stroke: "var(--color-put)",
    opacity: 0.8,
    dash: "6 4",
    width: 2,
  };
  if (lesson.level === 1) {
    return [
      target,
      {
        id: "start",
        label: "Where you began",
        params: start,
        iv: smileCurveIv(start),
        stroke: "var(--color-muted)",
        opacity: 0.7,
        dash: "2 4",
        width: 1.5,
      },
    ];
  }
  const calm: SmileCurveParams = { atmPct: lesson.answer.atmPct, slope: 0, convexity: 0 };
  return [
    target,
    {
      id: "calm",
      label: "Calm (flat at this ATM)",
      params: calm,
      iv: smileCurveIv(calm),
      stroke: "var(--color-muted)",
      opacity: 0.65,
      dash: "2 4",
      width: 1.5,
    },
  ];
}

export type SmileGoalMark = {
  id: string;
  role: "target" | "you";
  tone: "put" | "call" | "atm";
  strike: number;
  volPct: number;
  label: string;
};

function pointsForAsk(
  ask: SmileAsk,
  r: SmileWingReads,
  forward: number,
): { tone: SmileGoalMark["tone"]; tag: string; strike: number; vol: number }[] {
  if (ask === "atm") return [{ tone: "atm", tag: "ATM", strike: forward, vol: r.atm }];
  if (ask === "putVol" || ask === "putOver")
    return [{ tone: "put", tag: "25ΔP", strike: r.putStrike, vol: r.putVol }];
  if (ask === "rr")
    return [
      { tone: "put", tag: "25ΔP", strike: r.putStrike, vol: r.putVol },
      { tone: "call", tag: "25ΔC", strike: r.callStrike, vol: r.callVol },
    ];
  return [
    { tone: "atm", tag: "ATM", strike: forward, vol: r.atm },
    { tone: "put", tag: "25ΔP", strike: r.putStrike, vol: r.putVol },
    { tone: "call", tag: "25ΔC", strike: r.callStrike, vol: r.callVol },
  ];
}

/**
 * Target (crosshair) and you (filled) markers for the tracked value. ATM and 25Δ put vol sit at one
 * strike. Risk reversal and butterfly are differences, so each wing that defines them is marked;
 * the distance line still names the difference.
 */
export function smileGoalMarkers(
  rows: readonly SmileAsk[],
  target: SmileWingReads,
  yours: SmileWingReads | null,
  forward: number,
): SmileGoalMark[] {
  const out: SmileGoalMark[] = [];
  const seen = new Set<string>();
  for (const ask of rows) {
    const tPoints = pointsForAsk(ask, target, forward);
    const yPoints = yours ? pointsForAsk(ask, yours, forward) : [];
    tPoints.forEach((p, i) => {
      if (seen.has(p.tag)) return;
      seen.add(p.tag);
      out.push({
        id: `target-${p.tag}`,
        role: "target",
        tone: p.tone,
        strike: p.strike,
        volPct: p.vol * 100,
        label: `Target ${p.tag}`,
      });
      const y = yPoints[i];
      if (y) {
        out.push({
          id: `you-${y.tag}`,
          role: "you",
          tone: y.tone,
          strike: y.strike,
          volPct: y.vol * 100,
          label: `You ${y.tag}`,
        });
      }
    });
  }
  return out;
}

/** How many vol points one slider step of `knob` moves the first tracked row, at `state`. */
export function smileStepEffect(
  ask: SmileAsk,
  knob: "vol" | "slope" | "convexity",
  step: number,
  state: { atmPct: number; slope: number; convexity: number; days: number },
): number {
  const read = (s: typeof state) => smileWingReads(s.atmPct, s.slope, s.convexity, s.days)[ask];
  const bumped =
    knob === "vol"
      ? { ...state, atmPct: state.atmPct + step }
      : knob === "slope"
        ? { ...state, slope: state.slope + step }
        : { ...state, convexity: state.convexity + step };
  return Math.abs(read(bumped) - read(state)) * 100;
}
