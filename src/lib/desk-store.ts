import { create } from "zustand";
import { rollCase, rollPriceCase, type PriceLevel } from "@/lib/cases";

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
  forwardCase: number;
  priceCase: number;
  deltaCase: number;
  smileCase: number;
  rerollForward: () => void;
  rerollPrice: (level: PriceLevel) => void;
  rerollDelta: () => void;
  rerollSmile: () => void;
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
  forwardCase: 1842,
  priceCase: 10003,
  deltaCase: 3630,
  smileCase: 4188,
  rerollForward: () => set({ forwardCase: rollCase() }),
  rerollPrice: (level) => set({ priceCase: rollPriceCase(level) }),
  rerollDelta: () => set({ deltaCase: rollCase() }),
  rerollSmile: () => set({ smileCase: rollCase() }),
}));
