"use client";

import { useState } from "react";
import { CircleCheckIcon, LightbulbIcon, LoaderCircleIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import type { Finding } from "@/lib/smart-swimmer";
import { cn } from "@/lib/utils";
import { ChangePreview } from "./change-preview";
import type { ShownFinding } from "./use-smart-swimmer";

/**
 * Smart Swimmer's findings, shown in place on the sheet next to the item they're about. They sit at
 * half opacity so the workout still reads first, and come up to full strength on hover or focus.
 *
 * Nothing in a box changes size while its item is being re-checked: it dims, and Apply is disabled
 * until the re-check lands. A re-check that no longer raises an issue leaves a one-line "Resolved"
 * in its place for a few seconds.
 */
export function InsightBoxes({
  findings,
  resolved,
  onDismiss,
  onApplyChange,
}: {
  findings: ShownFinding[];
  resolved: Finding[];
  onDismiss: (f: Finding) => void;
  onApplyChange: (f: Finding) => void;
}) {
  if (findings.length === 0 && resolved.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {findings.map((f) => (
        <InsightBox key={f.id} finding={f} onDismiss={onDismiss} onApplyChange={onApplyChange} />
      ))}
      {resolved.map((f) => (
        <p
          key={f.id}
          role="status"
          className="flex min-w-0 items-center gap-2 rounded-lg border border-dashed border-primary/30 px-3 py-2 text-sm text-primary animate-in fade-in"
        >
          <CircleCheckIcon className="size-4 shrink-0" />
          <span className="shrink-0 font-medium">Resolved</span>
          <span className="truncate text-muted-foreground">{f.title}</span>
        </p>
      ))}
    </div>
  );
}

function InsightBox({
  finding: f,
  onDismiss,
  onApplyChange,
}: {
  finding: ShownFinding;
  onDismiss: (f: Finding) => void;
  onApplyChange: (f: Finding) => void;
}) {
  const [why, setWhy] = useState(false);
  return (
    <div
      role="note"
      aria-label={f.kind === "warning" ? "Smart Swimmer warning" : "Smart Swimmer insight"}
      className={cn(
        "flex gap-2.5 rounded-lg border border-dashed border-primary/40 bg-card p-3 transition-opacity duration-300 animate-in fade-in focus-within:opacity-100 hover:opacity-100",
        f.outdated ? "opacity-35" : "opacity-50",
      )}
    >
      {f.kind === "warning" ? (
        <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
      ) : (
        <LightbulbIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      )}
      <div className="grid min-w-0 flex-1 gap-1">
        <p className="text-sm font-medium">{f.title}</p>
        <div className="flex h-4 items-center gap-3 text-xs">
          <span className="text-primary">Smart Swimmer {f.kind === "warning" ? "warning" : "insight"}</span>
          <button
            type="button"
            aria-expanded={why}
            onClick={() => setWhy(!why)}
            className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {why ? "Hide why" : "Why?"}
          </button>
          {f.outdated && (
            <span className="flex items-center gap-1 text-muted-foreground">
              <LoaderCircleIcon className="size-3 animate-spin" />
              Rechecking
            </span>
          )}
        </div>
        {why && <p className="text-sm text-muted-foreground">{f.detail}</p>}
        {f.change && (
          <div className="pt-1">
            <ChangePreview
              change={f.change}
              onApply={() => onApplyChange(f)}
              disabledReason={f.outdated || !f.changeCurrent ? "Waiting for the re-check" : undefined}
            />
          </div>
        )}
      </div>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => onDismiss(f)}
        className="-m-1 size-6 shrink-0 rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
