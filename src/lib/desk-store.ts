import { create } from "zustand";
import {
  rollSmileCase,
  rollDeltaCase,
  rollForwardCase,
  rollIvCase,
  rollPriceCase,
  type PriceLevel,
} from "@/lib/cases";
import type { CasePage } from "@/lib/case-ranges";
import { rollGreeksCase } from "@/lib/greeks-cases";
import { rollBookCase } from "@/lib/book-cases";

export type DeskState = {
  spot: number;
  ratePct: number;
  divPct: number;
  days: number;
  atmPct: number;
  slope: number;
  convexity: number;
  probePct: number;
  setSpot: (value: number) => void;
  setRatePct: (value: number) => void;
  setDivPct: (value: number) => void;
  setDays: (value: number) => void;
  setAtmPct: (value: number) => void;
  setSlope: (value: number) => void;
  setConvexity: (value: number) => void;
  setProbePct: (value: number) => void;
  setSmile: (slope: number, convexity: number) => void;
  /** Case on means each free lever uses its case travel. Off means open travel. */
  caseOn: Record<CasePage, boolean>;
  setCaseOn: (page: CasePage, on: boolean) => void;
  forwardCase: number;
  priceCase: number;
  deltaCase: number;
  smileCase: number;
  rerollForward: (level: PriceLevel) => void;
  rerollPrice: (level: PriceLevel) => void;
  rerollDelta: (level: PriceLevel) => void;
  /** Set a case by its number: the level comes from the leading digit. Callers pass a valid number. */
  setForwardCase: (caseNumber: number) => void;
  setPriceCase: (caseNumber: number) => void;
  setDeltaCase: (caseNumber: number) => void;
  rerollSmile: (level: PriceLevel) => void;
  setSmileCase: (caseNumber: number) => void;
  ivCase: number;
  rerollIv: (level: PriceLevel) => void;
  setIvCase: (caseNumber: number) => void;
  applyIvLevers: (value: { atmPct: number }) => void;
  greeksCase: number;
  rerollGreeks: (level: PriceLevel) => void;
  setGreeksCase: (caseNumber: number) => void;
  /** Greeks case: every lever the page shows, held ones included (spot, rate, yield, β too). */
  applyGreeksLevers: (value: {
    spot: number;
    ratePct: number;
    divPct: number;
    days: number;
    atmPct: number;
    slope: number;
    convexity: number;
    probePct: number;
  }) => void;
  bookCase: number;
  rerollBook: (level: PriceLevel) => void;
  setBookCase: (caseNumber: number) => void;
  applyForwardLevers: (value: {
    spot: number;
    ratePct: number;
    divPct: number;
    days: number;
  }) => void;
  applyPriceLevers: (value: {
    spot: number;
    ratePct: number;
    divPct: number;
    days: number;
    atmPct: number;
  }) => void;
  applyDeltaLevers: (value: { days: number; atmPct: number; slope: number }) => void;
  applySmileLevers: (value: {
    atmPct: number;
    slope: number;
    convexity: number;
    days: number;
  }) => void;
  applyForwardPreset: (value: {
    spot: number;
    ratePct: number;
    divPct: number;
    days: number;
  }) => void;
  applyPricePreset: (value: {
    spot: number;
    ratePct: number;
    divPct: number;
    days: number;
    atmPct: number;
    probePct: number;
  }) => void;
  applyDeltaPreset: (value: {
    days: number;
    atmPct: number;
    slope: number;
    probePct: number;
  }) => void;
  applyGreeksPreset: (value: {
    spot: number;
    ratePct: number;
    divPct: number;
    days: number;
    atmPct: number;
    slope: number;
    convexity: number;
    probePct: number;
  }) => void;
};

export const useDeskStore = create<DeskState>((set) => ({
  spot: 100,
  ratePct: 4,
  divPct: 1.5,
  days: 30,
  atmPct: 22,
  slope: -0.45,
  convexity: 0.35,
  probePct: 90,
  setSpot: (spot) => set({ spot }),
  setRatePct: (ratePct) => set({ ratePct }),
  setDivPct: (divPct) => set({ divPct }),
  setDays: (days) => set({ days }),
  setAtmPct: (atmPct) => set({ atmPct }),
  setSlope: (slope) => set({ slope }),
  setConvexity: (convexity) => set({ convexity }),
  setProbePct: (probePct) => set({ probePct }),
  setSmile: (slope, convexity) => set({ slope, convexity }),
  caseOn: { price: true, forward: true, delta: true, smile: true, greeks: true, iv: true },
  setCaseOn: (page, on) => set((state) => ({ caseOn: { ...state.caseOn, [page]: on } })),
  forwardCase: 10842,
  priceCase: 10003,
  deltaCase: 10312,
  smileCase: 10188,
  ivCase: 10420,
  rerollForward: (level) => set({ forwardCase: rollForwardCase(level) }),
  rerollPrice: (level) => set({ priceCase: rollPriceCase(level) }),
  rerollDelta: (level) => set({ deltaCase: rollDeltaCase(level) }),
  setForwardCase: (forwardCase) => set({ forwardCase }),
  setPriceCase: (priceCase) => set({ priceCase }),
  setDeltaCase: (deltaCase) => set({ deltaCase }),
  rerollSmile: (level) => set({ smileCase: rollSmileCase(level) }),
  setSmileCase: (smileCase) => set({ smileCase }),
  rerollIv: (level) => set({ ivCase: rollIvCase(level) }),
  setIvCase: (ivCase) => set({ ivCase }),
  applyIvLevers: ({ atmPct }) => set({ atmPct }),
  greeksCase: 10106,
  rerollGreeks: (level) => set({ greeksCase: rollGreeksCase(level) }),
  setGreeksCase: (greeksCase) => set({ greeksCase }),
  applyGreeksLevers: ({ spot, ratePct, divPct, days, atmPct, slope, convexity, probePct }) =>
    set({ spot, ratePct, divPct, days, atmPct, slope, convexity, probePct }),
  bookCase: 10204,
  rerollBook: (level) => set({ bookCase: rollBookCase(level) }),
  setBookCase: (bookCase) => set({ bookCase }),
  applyForwardLevers: ({ spot, ratePct, divPct, days }) => set({ spot, ratePct, divPct, days }),
  applyPriceLevers: ({ spot, ratePct, divPct, days, atmPct }) =>
    set({ spot, ratePct, divPct, days, atmPct }),
  applyDeltaLevers: ({ days, atmPct, slope }) => set({ days, atmPct, slope }),
  applySmileLevers: ({ atmPct, slope, convexity, days }) => set({ atmPct, slope, convexity, days }),
  applyForwardPreset: ({ spot, ratePct, divPct, days }) =>
    set((state) => ({
      spot,
      ratePct,
      divPct,
      days,
      caseOn: { ...state.caseOn, forward: false },
    })),
  applyPricePreset: ({ spot, ratePct, divPct, days, atmPct, probePct }) =>
    set((state) => ({
      spot,
      ratePct,
      divPct,
      days,
      atmPct,
      probePct,
      caseOn: { ...state.caseOn, price: false },
    })),
  applyDeltaPreset: ({ days, atmPct, slope, probePct }) =>
    set((state) => ({
      days,
      atmPct,
      slope,
      probePct,
      caseOn: { ...state.caseOn, delta: false },
    })),
  applyGreeksPreset: ({ spot, ratePct, divPct, days, atmPct, slope, convexity, probePct }) =>
    set((state) => ({
      spot,
      ratePct,
      divPct,
      days,
      atmPct,
      slope,
      convexity,
      probePct,
      caseOn: { ...state.caseOn, greeks: false },
    })),
}));
