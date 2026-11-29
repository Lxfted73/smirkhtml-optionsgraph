import type { ReactNode } from "react";
import type { DeltaSnapTarget } from "@/lib/delta-snap";

export const SNAP_CHIP_ORDER = ["call-10", "call-25", "call-50", "atm", "call-75", "call-90"];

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
}) {
  const byId = new Map(targets.map((item) => [item.id, item]));
  return (
    <div className="mt-2" data-testid={`${testIdPrefix}-snap-bar`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">Jump to a usual delta</p>
        <button
          type="button"
          data-testid={`${testIdPrefix}-snap-toggle`}
          aria-pressed={snapOn}
          onClick={onToggle}
          className={
            "min-h-11 rounded-full border px-3 text-sm " +
            (snapOn ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg")
          }
        >
          {snapOn ? "Snap on" : "Snap off"}
        </button>
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        {allIds.map((id) => {
          const target = byId.get(id);
          const on = target != null && activeId === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`${testIdPrefix}-snap-chip-${id}`}
              disabled={!target}
              aria-pressed={on}
              onClick={() => target && onPick(target)}
              className={
                "min-h-11 min-w-14 flex-1 rounded-full border px-2 text-sm " +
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
      <p
        key={pulseKey}
        data-testid={`${testIdPrefix}-snap-status`}
        className={"mt-1 min-h-5 text-sm text-brass " + (pulseKey ? "snap-tick" : "")}
      >
        {snapOn && activeId
          ? `Snapped to ${byId.get(activeId)?.label ?? ""}`
          : snapOn
            ? "Drag or slide to a tick to snap."
            : activeId
              ? `On ${byId.get(activeId)?.label ?? ""} · free selection.`
              : "Free selection."}
      </p>
      {children}
    </div>
  );
}

function chipFallback(id: string): string {
  if (id === "atm") return "ATM";
  const n = id.replace("call-", "");
  return `${n}Δ`;
}
