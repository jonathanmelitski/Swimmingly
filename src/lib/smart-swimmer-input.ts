import { blockSelection, stepSelection } from "@/components/workout/selection";
import {
  blockTotals,
  describeAlert,
  describeGoal,
  describeStroke,
  EQUIPMENT_LABELS,
  formatDistance,
  MODE_LABELS,
  STROKE_LABELS,
  workoutTotals,
} from "./workout/format";
import type { IntervalBlock, IntervalStep, WorkoutContent, WorkoutStep } from "./workout/schema";

/**
 * Smart Swimmer checks a workout in parallel pieces: one check for the workout as a whole, and one
 * for each item (warm-up, each set, cool-down). Each check sees its own item in full and everything
 * else as a coarse summary.
 *
 * `checkInput` is the exact text a check sends to the model, built the same way on the client and
 * the server. The client uses it as the cache key: a check only re-runs when what it would read has
 * changed. The summaries are deliberately coarse (no send-offs, no names of other sets) so that
 * editing one set rarely invalidates its neighbors.
 */
export type CheckTarget = "workout" | "warmup" | "cooldown" | `block:${string}`;

export function checkTargets(content: WorkoutContent): CheckTarget[] {
  return [
    "workout",
    ...(content.warmup ? (["warmup"] as const) : []),
    ...content.blocks.map((b) => blockSelection(b.id) as `block:${string}`),
    ...(content.cooldown ? (["cooldown"] as const) : []),
  ];
}

export const isCheckTarget = (content: WorkoutContent, t: string): t is CheckTarget =>
  (checkTargets(content) as string[]).includes(t);

export function checkInput(content: WorkoutContent, target: CheckTarget): string {
  return target === "workout" ? workoutInput(content) : itemInput(content, target);
}

function workoutInput(w: WorkoutContent): string {
  const totals = workoutTotals(w);
  return [
    `[workout] Name: ${quote(w.displayName)}`,
    `Aim: ${w.aim ? quote(w.aim) : "(none)"}`,
    where(w),
    `Total: ${formatDistance(totals.distance, w.distanceUnit)}`,
    `Notes: ${w.notes ? quote(w.notes) : "(none)"}`,
    "",
    "Parts, in order (summaries):",
    ...parts(w).map((p) => `- ${p.summary}`),
  ].join("\n");
}

function itemInput(w: WorkoutContent, target: CheckTarget): string {
  const all = parts(w);
  const i = all.findIndex((p) => p.target === target);
  const before = all.slice(0, i).filter((p) => p.exists);
  const after = all.slice(i + 1);
  return [
    `Workout aim: ${w.aim ? quote(w.aim) : "(none)"}`,
    where(w),
    "",
    "Before this item (summaries):",
    ...(before.length ? before.map((p) => `- ${p.summary}`) : ["- (nothing, this is the start)"]),
    "",
    "The item to check, in full:",
    all[i].detail(),
    "",
    "After this item (summaries):",
    ...after.map((p) => `- ${p.summary}`),
  ].join("\n");
}

type Part = { target: CheckTarget; exists: boolean; summary: string; detail: () => string };

function parts(w: WorkoutContent): Part[] {
  const unit = w.distanceUnit;
  const single = (target: "warmup" | "cooldown", label: string, step?: WorkoutStep): Part => ({
    target,
    exists: !!step,
    summary: step ? `${label}: ${stepSummary(step)}` : `${label}: (none)`,
    detail: () => `[${target}] ${label}: ${stepLine(step!)}`,
  });
  return [
    single("warmup", "Warm-up", w.warmup),
    ...w.blocks.map((b, i) => ({
      target: blockSelection(b.id) as `block:${string}`,
      exists: true,
      summary: blockSummary(b, i, unit),
      detail: () => blockDetail(b, i),
    })),
    single("cooldown", "Cool-down", w.cooldown),
  ];
}

function where(w: WorkoutContent) {
  return w.location === "openWater" ? "Open water" : `Pool: ${w.poolLength ?? 25} ${w.distanceUnit}`;
}

function blockSummary(b: IntervalBlock, i: number, unit: WorkoutContent["distanceUnit"]): string {
  const work = b.steps.filter((s) => s.purpose === "work");
  const kinds = unique(work.map((s) => [s.stroke && STROKE_LABELS[s.stroke], s.mode && MODE_LABELS[s.mode]].filter(Boolean).join(" ")));
  const zones = b.steps.flatMap((s) => (s.alert?.type === "heartRateZone" ? [s.alert.zone] : []));
  const facts = [
    `${b.iterations} round${b.iterations === 1 ? "" : "s"}`,
    formatDistance(blockTotals(b).distance, unit),
    kinds.filter(Boolean).join(", ").toLowerCase(),
    work.some((s) => s.goal.type === "distanceWithTime") && "on send-offs",
    b.steps.some((s) => s.purpose === "recovery") && "with rest steps",
    unique(work.flatMap((s) => s.equipment ?? [])).map((e) => EQUIPMENT_LABELS[e].toLowerCase()).join(", "),
    zones.length > 0 && `up to heart rate zone ${Math.max(...zones)}`,
  ].filter((f): f is string => typeof f === "string" && f !== "");
  return `Set ${i + 1}${b.aim ? `, aim ${quote(b.aim)}` : ""}: ${facts.join(", ")}`;
}

function stepSummary(step: WorkoutStep): string {
  return [describeGoal(step.goal), describeStroke(step)?.toLowerCase()].filter(Boolean).join(" ");
}

function blockDetail(b: IntervalBlock, i: number): string {
  const name = b.displayName ? quote(b.displayName) : "(no name)";
  const aim = b.aim ? quote(b.aim) : "(none)";
  return [
    `[${blockSelection(b.id)}] Set ${i + 1}, name ${name}, aim ${aim}, ${b.iterations} round${b.iterations === 1 ? "" : "s"} of:`,
    ...b.steps.map((s) => `  [${stepSelection(s.id)}] ${stepLine(s)}`),
  ].join("\n");
}

function stepLine(step: WorkoutStep | IntervalStep): string {
  const isRest = "purpose" in step && step.purpose === "recovery";
  let goal = isRest ? `Rest ${step.goal.type === "open" ? "until ready" : describeGoal(step.goal)}` : describeGoal(step.goal);
  if ("seconds" in step.goal) goal += ` (${step.goal.seconds} s)`;
  const parts = [goal];
  const stroke = describeStroke(step);
  if (stroke) parts.push(stroke);
  if (step.equipment?.length) parts.push(`with ${step.equipment.map((e) => EQUIPMENT_LABELS[e].toLowerCase()).join(", ")}`);
  if (step.alert) parts.push(`watch alert: ${describeAlert(step.alert)}`);
  parts.push(`label: ${step.displayName ? quote(step.displayName) : "(none)"}`);
  parts.push(`notes: ${step.notes ? quote(step.notes) : "(none)"}`);
  return parts.join("; ");
}

const unique = <T>(xs: T[]) => [...new Set(xs)];
const quote = (s: string) => JSON.stringify(s);
