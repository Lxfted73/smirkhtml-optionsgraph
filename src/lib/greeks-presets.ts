/**
 * Named example setups for the Greeks page, reused from the Delta (and Price)
 * teaching presets (free practice; the scored cases live in greeks-cases.ts). Figures are illustrative.
 */
import { PRICE_OPEN, GREEKS_TRAVEL, SMILE_HELD, SMILE_OPEN } from "./case-ranges.ts";
import { DELTA_PRESET_HELD, DELTA_PRESETS } from "./delta-presets.ts";

export type GreeksPreset = {
  id: string;
  name: string;
  description: string;
  spot: number;
  ratePct: number;
  divPct: number;
  days: number;
  atmPct: number;
  slope: number;
  convexity: number;
  probePct: number;
};

const IDS = ["calm-blue-chip", "earnings-week", "deep-itm-call", "otm-lottery", "leap-180", "put-25d"] as const;

export const GREEKS_PRESETS: readonly GreeksPreset[] = IDS.map((id) => {
  const src = DELTA_PRESETS.find((p) => p.id === id);
  if (!src) throw new Error(`Greeks preset ${id} is missing from DELTA_PRESETS`);
  return {
    id: src.id,
    name: src.name,
    description: /illustrative/i.test(src.description)
      ? src.description
      : `${src.description} Figures are illustrative.`,
    spot: DELTA_PRESET_HELD.spot,
    ratePct: DELTA_PRESET_HELD.ratePct,
    divPct: DELTA_PRESET_HELD.divPct,
    days: src.days,
    atmPct: src.atmPct,
    slope: src.slope,
    convexity: SMILE_HELD.convexity,
    probePct: src.probePct,
  };
});

export function greeksPresetInOpenTravel(preset: GreeksPreset): boolean {
  const inRange = (value: number, r: { min: number; max: number }) => value >= r.min && value <= r.max;
  return (
    inRange(preset.spot, PRICE_OPEN.spot) &&
    inRange(preset.ratePct, PRICE_OPEN.rate) &&
    inRange(preset.divPct, PRICE_OPEN.div) &&
    inRange(preset.days, SMILE_OPEN.days) &&
    inRange(preset.atmPct, SMILE_OPEN.vol) &&
    inRange(preset.slope, SMILE_OPEN.slope) &&
    inRange(preset.convexity, SMILE_OPEN.convexity) &&
    inRange(preset.probePct, GREEKS_TRAVEL.strike.open)
  );
}
