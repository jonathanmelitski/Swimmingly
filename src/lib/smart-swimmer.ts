import { findSelected, type Selection } from "@/components/workout/selection";
import * as edit from "./workout/edit";
import { AIM_MAX, type IntervalBlock, type WorkoutContent, type WorkoutStep } from "./workout/schema";

// Smart Swimmer only suggests; the swimmer adopts. Wording suggestions replace one text field.
// Structural changes ride on a finding and replace one whole item (a set, the warm-up or the
// cool-down) with a revised version the swimmer can preview and apply in one click.
export const SUGGESTION_FIELDS = ["displayName", "aim", "notes"] as const;
export type SuggestionField = (typeof SUGGESTION_FIELDS)[number];

export type Suggestion = {
  id: string;
  target: Selection;
  field: SuggestionField;
  /** The field's value when the review ran. Once the swimmer edits the field, the suggestion no longer applies. */
  original: string | undefined;
  value: string;
  reason: string;
};

export type ChangeTarget = `block:${string}` | "warmup" | "cooldown";

export type StructuralChange =
  | { target: `block:${string}`; label: string; before: IntervalBlock; after: IntervalBlock }
  | { target: "warmup" | "cooldown"; label: string; before: WorkoutStep | null; after: WorkoutStep };

export type Finding = {
  id: string;
  kind: "warning" | "insight";
  title: string;
  detail: string;
  target: Selection | null;
  /** A concrete fix for what the finding describes. */
  change?: StructuralChange;
};

/** One check's result: the workout as a whole, or one item (see smart-swimmer-input.ts). */
export type CheckResult = {
  /** What the workout trains, as Smart Swimmer reads it. Only the workout-level check returns one. */
  read: string | null;
  findings: Finding[];
  suggestions: Suggestion[];
};

export type CheckResponse = { ok: true; result: CheckResult } | { ok: false; error: string };

/** The field's current value, or null if the target doesn't exist or has no such field. */
export function fieldValue(content: WorkoutContent, target: Selection, field: SuggestionField): string | undefined | null {
  const item = findSelected(content, target);
  if (target !== "workout" && item.kind === "workout") return null;
  switch (item.kind) {
    case "workout":
      return content[field];
    case "block":
      return field === "notes" ? null : item.block[field];
    case "warmup":
    case "cooldown":
    case "step":
      return field === "aim" ? null : item.step[field];
  }
}

export function fieldMaxLength(target: Selection, field: SuggestionField): number {
  if (field === "displayName") return 80;
  if (field === "aim") return AIM_MAX;
  return target === "workout" ? 2000 : 500;
}

export function setField(content: WorkoutContent, target: Selection, field: SuggestionField, value: string): WorkoutContent {
  const item = findSelected(content, target);
  switch (item.kind) {
    case "workout":
      return target === "workout" ? { ...content, [field]: value } : content;
    case "warmup":
    case "cooldown":
      return field === "aim" ? content : { ...content, [item.kind]: { ...item.step, [field]: value } };
    case "block":
      return field === "notes" ? content : edit.updateBlock(content, item.block.id, (b) => ({ ...b, [field]: value }));
    case "step":
      return field === "aim" ? content : edit.updateStep(content, item.block.id, item.step.id, (s) => ({ ...s, [field]: value }));
  }
}

export function changeItem(content: WorkoutContent, target: ChangeTarget): IntervalBlock | WorkoutStep | null {
  if (target === "warmup" || target === "cooldown") return content[target] ?? null;
  return content.blocks.find((b) => `block:${b.id}` === target) ?? null;
}

// Key order differs between client-built and server-parsed objects, so compare canonically.
const canonical = (v: unknown) =>
  JSON.stringify(v ?? null, (_, x) =>
    x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x,
  );

export const sameItem = (a: unknown, b: unknown) => canonical(a) === canonical(b);

/** A change applies only while its item still looks the way it did when the review ran. */
export const changeIsCurrent = (content: WorkoutContent, change: StructuralChange) =>
  sameItem(changeItem(content, change.target), change.before);

export function applyChange(content: WorkoutContent, change: StructuralChange): WorkoutContent {
  if (change.target === "warmup" || change.target === "cooldown") return { ...content, [change.target]: change.after };
  const after = change.after as IntervalBlock;
  return edit.updateBlock(content, after.id, () => after);
}
