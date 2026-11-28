import { useEffect, useRef } from "react";
import { clampToRange, type Range } from "@/lib/case-ranges";

export type ClampItem = { value: number; range: Range; set: (value: number) => void };

/**
 * While the case is on, a free lever that sits outside its case range moves to the
 * nearest edge. Nothing happens while the case is off, so turning it off never snaps.
 */
export function useCaseClamp(caseOn: boolean, items: ClampItem[]) {
  const latest = useRef(items);
  latest.current = items;
  const key = items.map((item) => `${item.value}|${item.range.min}|${item.range.max}`).join(",");
  useEffect(() => {
    if (!caseOn) return;
    for (const item of latest.current) {
      const next = clampToRange(item.value, item.range);
      if (next !== item.value) item.set(next);
    }
  }, [caseOn, key]);
}
