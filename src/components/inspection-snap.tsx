import type { ReactNode } from "react";
import { snapLabelOfId, type DeltaSnapTarget } from "@/lib/delta-snap";

/** Left to right by strike, like the chart: 10Δ put, 25Δ put, ATM, 50Δ call, 25Δ call, 10Δ call. */
export const SNAP_CHIP_ORDER = ["call-90", "call-75", "atm", "call-50", "call-25", "call-10"];

/**
 * Compact inspection snap controls, shared by Delta and Greeks.
 * On a phone the chips stay on one horizontally scrollable row so the
 * sticky chart dock does not cover the levers and text below.
 */
export function InspectionSnapBar({
  targets,
  allIds = SNAP_CHIP_ORDER,
  activeId,
  snapOn,
  pulseKey,
  testIdPrefix,
  onToggle,
  onPick,
  children,
  dense = false,
}: {
  targets: DeltaSnapTarget[];
  allIds?: string[];
  activeId: string | null;
  snapOn: boolean;
  pulseKey: number;
  testIdPrefix: string;
  onToggle: () => void;
  onPick: (target: DeltaSnapTarget) => void;
  children?: ReactNode;
  /**
   * Phone: toggle and chips share one horizontally scrollable row of 36px chips, so the pinned
   * dock stays short enough to see the levers under it (Delta). Greeks keeps the 3-column grid.
   */
  dense?: boolean;
}) {
  const byId = new Map(targets.map((item) => [item.id, item]));
  const status =
    snapOn && activeId
      ? `Snapped to ${byId.get(activeId)?.label ?? ""}`
      : snapOn
        ? "Drag or slide to a tick to snap."
        : activeId
          ? `On ${byId.get(activeId)?.label ?? ""} · free selection.`
          : "Free selection.";
  return (
    <div className="mt-1" data-testid={`${testIdPrefix}-snap-bar`}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-testid={`${testIdPrefix}-snap-toggle`}
          aria-pressed={snapOn}
          aria-label={snapOn ? "Snap on" : "Snap off"}
          onClick={onToggle}
          className={
            "min-h-9 shrink-0 rounded-full border px-2.5 text-xs md:min-h-11 md:px-3 md:text-sm " +
            (snapOn ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
          }
        >
          {snapOn ? "Snap on" : "Snap off"}
        </button>
        <p
          key={pulseKey}
          data-testid={`${testIdPrefix}-snap-status`}
          className={
            "min-w-0 flex-1 truncate text-xs text-brass md:text-sm " + (pulseKey ? "snap-tick" : "")
          }
        >
          {status}
        </p>
      </div>
      <div
        role="listbox"
        aria-label="Jump to a usual delta"
        className={
          dense
            ? "mt-1 flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] md:flex-wrap md:overflow-visible"
            : "mt-1 grid grid-cols-3 gap-1 pb-0.5 md:flex md:flex-wrap"
        }
      >
        {allIds.map((id) => {
          const target = byId.get(id);
          const on = target != null && activeId === id;
          return (
            <button
              key={id}
              type="button"
              role="option"
              aria-selected={on}
              data-testid={`${testIdPrefix}-snap-chip-${id}`}
              disabled={!target}
              aria-pressed={on}
              onClick={() => target && onPick(target)}
              className={
                (dense ? "min-h-9 shrink-0 px-2.5 " : "min-h-11 px-1.5 ") +
                "rounded-full border text-xs whitespace-nowrap md:min-h-11 md:px-3 md:text-sm " +
                (on
                  ? "border-brass bg-brass text-bg"
                  : target
                    ? "border-line bg-raised text-fg"
                    : "cursor-not-allowed border-line bg-raised text-muted opacity-40")
              }
            >
              {target?.label ?? chipFallback(id)}
            </button>
          );
        })}
      </div>
      {children}
    </div>
  );
}

function chipFallback(id: string): string {
  return snapLabelOfId(id);
}
