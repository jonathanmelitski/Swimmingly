import type { IntervalBlock, IntervalStep, WorkoutContent, WorkoutStep } from "@/lib/workout/schema";

export type Selection = "workout" | "warmup" | "cooldown" | `block:${string}` | `step:${string}`;

export const blockSelection = (blockId: string): Selection => `block:${blockId}`;
export const stepSelection = (stepId: string): Selection => `step:${stepId}`;

export type Selected =
  | { kind: "workout" }
  | { kind: "warmup" | "cooldown"; step: WorkoutStep }
  | { kind: "block"; block: IntervalBlock; blockIndex: number }
  | { kind: "step"; block: IntervalBlock; blockIndex: number; step: IntervalStep; stepIndex: number };

export function findSelected(content: WorkoutContent, selection: Selection): Selected {
  if (selection === "warmup" && content.warmup) return { kind: "warmup", step: content.warmup };
  if (selection === "cooldown" && content.cooldown) return { kind: "cooldown", step: content.cooldown };
  for (const [blockIndex, block] of content.blocks.entries()) {
    if (selection === blockSelection(block.id)) return { kind: "block", block, blockIndex };
    const stepIndex = block.steps.findIndex((s) => selection === stepSelection(s.id));
    if (stepIndex >= 0) return { kind: "step", block, blockIndex, step: block.steps[stepIndex], stepIndex };
  }
  return { kind: "workout" };
}

export function selectionOrder(content: WorkoutContent): Selection[] {
  return [
    ...(content.warmup ? (["warmup"] as const) : []),
    ...content.blocks.flatMap((b) => [blockSelection(b.id), ...b.steps.map((s) => stepSelection(s.id))]),
    ...(content.cooldown ? (["cooldown"] as const) : []),
  ];
}
