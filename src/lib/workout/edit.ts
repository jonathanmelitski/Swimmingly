/**
 * Pure, immutable edits on WorkoutContent. The editor composes these; nothing here
 * touches React or the network.
 */
import type {
  Goal,
  GoalType,
  IntervalBlock,
  IntervalStep,
  LengthUnit,
  Purpose,
  WorkoutContent,
  WorkoutStep,
} from "./schema";

export const newId = () => crypto.randomUUID();

/** A new workout starts empty: no warm-up, no sets, no cool-down. */
export function newWorkoutContent(): WorkoutContent {
  return {
    displayName: "Untitled workout",
    activity: "swimming",
    location: "pool",
    distanceUnit: "yd",
    poolLength: 25,
    blocks: [],
  };
}

export function newStep(unit: LengthUnit): WorkoutStep {
  return { id: newId(), goal: { type: "distance", distance: 100, unit } };
}

export function newIntervalStep(unit: LengthUnit, purpose: Purpose): IntervalStep {
  return purpose === "work"
    ? { ...newStep(unit), purpose, stroke: "free" }
    : { id: newId(), purpose, goal: { type: "time", seconds: 30 } };
}

export function newBlock(unit: LengthUnit): IntervalBlock {
  return { id: newId(), iterations: 4, steps: [newIntervalStep(unit, "work")] };
}

/** Convert a goal to another type, carrying over whatever values still apply. */
export function changeGoalType(goal: Goal, type: GoalType, unit: LengthUnit): Goal {
  const distance = "distance" in goal ? goal.distance : 100;
  const seconds = "seconds" in goal ? goal.seconds : 90;
  switch (type) {
    case "open":
      return { type };
    case "distance":
      return { type, distance, unit };
    case "time":
      return { type, seconds };
    case "distanceWithTime":
      return { type, distance, unit, seconds };
  }
}

function withGoalUnit<S extends WorkoutStep>(step: S, unit: LengthUnit): S {
  const g = step.goal;
  const goal = g.type === "distance" || g.type === "distanceWithTime" ? { ...g, unit } : g;
  const alert = step.alert?.type === "paceRange" ? { ...step.alert, unit } : step.alert;
  return { ...step, goal, alert };
}

/** Relabel every distance in the workout (100 yd -> 100 m). Values are not converted. */
export function setDistanceUnit(w: WorkoutContent, unit: LengthUnit): WorkoutContent {
  return {
    ...w,
    distanceUnit: unit,
    warmup: w.warmup && withGoalUnit(w.warmup, unit),
    cooldown: w.cooldown && withGoalUnit(w.cooldown, unit),
    blocks: w.blocks.map((b) => ({ ...b, steps: b.steps.map((s) => withGoalUnit(s, unit)) })),
  };
}

function move<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (index < 0 || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function updateBlock(
  w: WorkoutContent,
  blockId: string,
  fn: (b: IntervalBlock) => IntervalBlock,
): WorkoutContent {
  return { ...w, blocks: w.blocks.map((b) => (b.id === blockId ? fn(b) : b)) };
}

export function moveBlock(w: WorkoutContent, blockId: string, delta: -1 | 1): WorkoutContent {
  return { ...w, blocks: move(w.blocks, w.blocks.findIndex((b) => b.id === blockId), delta) };
}

export function removeBlock(w: WorkoutContent, blockId: string): WorkoutContent {
  return { ...w, blocks: w.blocks.filter((b) => b.id !== blockId) };
}

export function duplicateBlock(w: WorkoutContent, blockId: string, copyId = newId()): WorkoutContent {
  const i = w.blocks.findIndex((b) => b.id === blockId);
  if (i < 0) return w;
  const src = w.blocks[i];
  const copy = { ...src, id: copyId, steps: src.steps.map((s) => ({ ...s, id: newId() })) };
  return { ...w, blocks: [...w.blocks.slice(0, i + 1), copy, ...w.blocks.slice(i + 1)] };
}

export function updateStep(
  w: WorkoutContent,
  blockId: string,
  stepId: string,
  fn: (s: IntervalStep) => IntervalStep,
): WorkoutContent {
  return updateBlock(w, blockId, (b) => ({
    ...b,
    steps: b.steps.map((s) => (s.id === stepId ? fn(s) : s)),
  }));
}

export function moveStep(w: WorkoutContent, blockId: string, stepId: string, delta: -1 | 1) {
  return updateBlock(w, blockId, (b) => ({
    ...b,
    steps: move(b.steps, b.steps.findIndex((s) => s.id === stepId), delta),
  }));
}

/** Removing a block's last step removes the block, since blocks need at least one step. */
export function removeStep(w: WorkoutContent, blockId: string, stepId: string): WorkoutContent {
  const block = w.blocks.find((b) => b.id === blockId);
  if (block && block.steps.length <= 1) return removeBlock(w, blockId);
  return updateBlock(w, blockId, (b) => ({ ...b, steps: b.steps.filter((s) => s.id !== stepId) }));
}

export function duplicateStep(w: WorkoutContent, blockId: string, stepId: string, copyId = newId()) {
  return updateBlock(w, blockId, (b) => {
    const i = b.steps.findIndex((s) => s.id === stepId);
    if (i < 0) return b;
    const copy = { ...b.steps[i], id: copyId };
    return { ...b, steps: [...b.steps.slice(0, i + 1), copy, ...b.steps.slice(i + 1)] };
  });
}
