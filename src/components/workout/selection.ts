import type { IntervalBlock, IntervalStep, WorkoutContent, WorkoutStep } from "@/lib/workout/schema";

/** What the inspector is showing. */
export type Selection =
  | { kind: "workout" }
  | { kind: "warmup" }
  | { kind: "cooldown" }
  | { kind: "block"; blockId: string }
  | { kind: "step"; blockId: string; stepId: string };

export type Resolved =
  | { kind: "workout" }
  | { kind: "warmup"; step: WorkoutStep }
  | { kind: "cooldown"; step: WorkoutStep }
  | { kind: "block"; block: IntervalBlock; index: number }
  | { kind: "step"; block: IntervalBlock; blockIndex: number; step: IntervalStep; index: number };

/** Look up the selected thing; falls back to the workout if it no longer exists. */
export function resolveSelection(content: WorkoutContent, sel: Selection): Resolved {
  switch (sel.kind) {
    case "warmup":
      return content.warmup ? { kind: "warmup", step: content.warmup } : { kind: "workout" };
    case "cooldown":
      return content.cooldown ? { kind: "cooldown", step: content.cooldown } : { kind: "workout" };
    case "block": {
      const index = content.blocks.findIndex((b) => b.id === sel.blockId);
      return index >= 0 ? { kind: "block", block: content.blocks[index], index } : { kind: "workout" };
    }
    case "step": {
      const blockIndex = content.blocks.findIndex((b) => b.id === sel.blockId);
      const block = content.blocks[blockIndex];
      const index = block?.steps.findIndex((s) => s.id === sel.stepId) ?? -1;
      if (!block || index < 0) return { kind: "workout" };
      return { kind: "step", block, blockIndex, step: block.steps[index], index };
    }
    default:
      return { kind: "workout" };
  }
}

export function selectionKey(sel: Selection): string {
  switch (sel.kind) {
    case "block":
      return `block:${sel.blockId}`;
    case "step":
      return `step:${sel.stepId}`;
    default:
      return sel.kind;
  }
}

/** Every selectable item in reading order (the workout heading itself is excluded). */
export function selectionOrder(content: WorkoutContent): Selection[] {
  const out: Selection[] = [];
  if (content.warmup) out.push({ kind: "warmup" });
  for (const b of content.blocks) {
    out.push({ kind: "block", blockId: b.id });
    for (const s of b.steps) out.push({ kind: "step", blockId: b.id, stepId: s.id });
  }
  if (content.cooldown) out.push({ kind: "cooldown" });
  return out;
}

/** Parent in the hierarchy: step → set → workout. */
export function parentSelection(sel: Selection): Selection {
  return sel.kind === "step" ? { kind: "block", blockId: sel.blockId } : { kind: "workout" };
}
