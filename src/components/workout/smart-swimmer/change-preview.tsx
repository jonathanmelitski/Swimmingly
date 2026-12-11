"use client";

import { CheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StructuralChange } from "@/lib/smart-swimmer";
import { EQUIPMENT_LABELS, stepNotation } from "@/lib/workout/format";
import type { IntervalBlock, IntervalStep, WorkoutStep } from "@/lib/workout/schema";
import { cn } from "@/lib/utils";

/** A structural change as set notation, now and after, with the lines that differ picked out. */
export function ChangePreview({
  change,
  onApply,
  disabledReason,
}: {
  change: StructuralChange;
  onApply: () => void;
  /** Shown beside a disabled Apply button. The preview keeps its size so nothing around it moves. */
  disabledReason?: string;
}) {
  const before = notation(change.before);
  const after = notation(change.after);
  const roundsChanged = before.rounds !== after.rounds;

  return (
    <div className="grid gap-2.5 rounded-md bg-accent/70 p-2.5">
      <span className="text-xs font-medium">Suggested change: {change.label}</span>
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1.5">
        <dt className="text-xs text-muted-foreground">Now</dt>
        <dd>
          <Lines {...before} changed={() => false} />
        </dd>
        <dt className="text-xs text-muted-foreground">After</dt>
        <dd>
          <Lines {...after} roundsChanged={roundsChanged} changed={(line) => !before.lines.includes(line)} />
        </dd>
      </dl>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" className="w-fit bg-card" onClick={onApply} disabled={!!disabledReason}>
          <CheckIcon data-icon="inline-start" />
          Apply change
        </Button>
        {disabledReason && <span className="text-xs text-muted-foreground">{disabledReason}</span>}
      </div>
    </div>
  );
}

function Lines({
  rounds,
  lines,
  roundsChanged = false,
  changed,
}: {
  rounds?: number;
  lines: string[];
  roundsChanged?: boolean;
  changed: (line: string) => boolean;
}) {
  return (
    <div className="flex items-baseline gap-2">
      {rounds !== undefined && (
        <span className={cn("figures text-base font-semibold text-primary", roundsChanged && "underline underline-offset-4")}>
          {rounds}×
        </span>
      )}
      <ul className="figures grid text-base leading-snug">
        {lines.map((line, i) => (
          <li key={i} className={cn(changed(line) ? "font-semibold text-foreground" : "text-muted-foreground")}>
            {line}
          </li>
        ))}
      </ul>
    </div>
  );
}

function notation(item: IntervalBlock | WorkoutStep | null): { rounds?: number; lines: string[] } {
  if (!item) return { lines: ["None"] };
  if ("steps" in item) return { rounds: item.iterations, lines: item.steps.map(stepLine) };
  return { lines: [stepLine(item)] };
}

function stepLine(step: WorkoutStep | IntervalStep): string {
  const n = stepNotation(step);
  const isRest = "purpose" in step && step.purpose === "recovery";
  let line: string;
  if (isRest) line = step.goal.type === "open" ? "Rest until ready" : `Rest ${[n.figure, n.text].filter(Boolean).join(" ")}`;
  else line = [n.figure, n.text || "Swim", n.sendOff && `@ ${n.sendOff}`].filter(Boolean).join(" ");
  if (step.equipment?.length) line += `, ${step.equipment.map((e) => EQUIPMENT_LABELS[e].toLowerCase()).join(", ")}`;
  if (step.alert?.type === "heartRateZone") line += `, zone ${step.alert.zone}`;
  return line;
}
