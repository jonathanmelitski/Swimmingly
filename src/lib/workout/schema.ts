/**
 * Swim workout model, shaped after Apple WorkoutKit's `CustomWorkout` so a future
 * iOS/watchOS client can map it with little translation:
 *
 *   CustomWorkout(activity, location, displayName, warmup?, blocks, cooldown?)
 *     WorkoutStep(goal, alert?, displayName?)            -> WorkoutStep
 *     IntervalBlock(steps: [IntervalStep], iterations)   -> IntervalBlock
 *     IntervalStep(purpose: .work | .recovery, step)     -> IntervalStep
 *     WorkoutGoal .open | .distance | .time
 *                 | .poolSwimDistanceWithTime            -> Goal ("distanceWithTime" = a send-off)
 *     WorkoutAlert heart-rate zone | speed (pace) range  -> Alert
 *
 * Swim-specific fields WorkoutKit has no slot for (stroke, mode, equipment, notes, pool length)
 * are additive and can be dropped or folded into `displayName` when exporting.
 *
 * Shared by client and server; the server re-validates every write with these schemas.
 */
import { z } from "zod";

export const SCHEMA_VERSION = 1;

export const LENGTH_UNITS = ["yd", "m"] as const;
export const lengthUnitSchema = z.enum(LENGTH_UNITS);
export type LengthUnit = z.infer<typeof lengthUnitSchema>;

const id = z.string().min(1).max(64);
const distance = z.number().positive().max(100_000);
const seconds = z.number().int().positive().max(24 * 3600);
const optionalText = (max: number) => z.string().trim().min(1).max(max).optional();

// --- Goal (WorkoutGoal) ------------------------------------------------------

export const goalSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("open") }),
  z.object({ type: z.literal("distance"), distance, unit: lengthUnitSchema }),
  z.object({ type: z.literal("time"), seconds }),
  /** Swim `distance` leaving every `seconds` — WorkoutKit's poolSwimDistanceWithTime. */
  z.object({ type: z.literal("distanceWithTime"), distance, unit: lengthUnitSchema, seconds }),
]);
export type Goal = z.infer<typeof goalSchema>;
export type GoalType = Goal["type"];

// --- Alert (WorkoutAlert) ----------------------------------------------------

export const alertSchema = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("heartRateZone"), zone: z.number().int().min(1).max(5) }),
    z.object({
      type: z.literal("paceRange"),
      unit: lengthUnitSchema,
      /** Faster bound, seconds per 100 units. */
      fastSecondsPer100: seconds,
      /** Slower bound, seconds per 100 units. */
      slowSecondsPer100: seconds,
    }),
  ])
  .refine((a) => a.type !== "paceRange" || a.fastSecondsPer100 <= a.slowSecondsPer100, {
    message: "The fast pace must be quicker than the slow pace",
  });
export type Alert = z.infer<typeof alertSchema>;

// --- Swim extensions -----------------------------------------------------------

export const STROKES = ["free", "back", "breast", "fly", "im", "choice"] as const;
export const strokeSchema = z.enum(STROKES);
export type Stroke = z.infer<typeof strokeSchema>;

export const MODES = ["swim", "kick", "pull", "drill"] as const;
export const modeSchema = z.enum(MODES);
export type Mode = z.infer<typeof modeSchema>;

export const EQUIPMENT = ["fins", "paddles", "pullBuoy", "kickboard", "snorkel"] as const;
export const equipmentSchema = z.enum(EQUIPMENT);
export type Equipment = z.infer<typeof equipmentSchema>;

// --- Steps & blocks ------------------------------------------------------------

export const workoutStepSchema = z.object({
  id,
  goal: goalSchema,
  alert: alertSchema.optional(),
  displayName: optionalText(80),
  stroke: strokeSchema.optional(),
  mode: modeSchema.optional(),
  equipment: z.array(equipmentSchema).max(EQUIPMENT.length).optional(),
  notes: optionalText(500),
});
export type WorkoutStep = z.infer<typeof workoutStepSchema>;

export const PURPOSES = ["work", "recovery"] as const;
export const purposeSchema = z.enum(PURPOSES);
export type Purpose = z.infer<typeof purposeSchema>;

export const intervalStepSchema = workoutStepSchema.extend({ purpose: purposeSchema });
export type IntervalStep = z.infer<typeof intervalStepSchema>;

export const MAX_ITERATIONS = 99;

export const intervalBlockSchema = z.object({
  id,
  displayName: optionalText(80),
  iterations: z.number().int().min(1).max(MAX_ITERATIONS),
  steps: z.array(intervalStepSchema).min(1).max(30),
});
export type IntervalBlock = z.infer<typeof intervalBlockSchema>;

// --- Workout -------------------------------------------------------------------

export const LOCATIONS = ["pool", "openWater"] as const;
export const locationSchema = z.enum(LOCATIONS);
export type Location = z.infer<typeof locationSchema>;

/** Everything the user edits. Ownership, ids and timestamps live outside this. */
export const workoutContentSchema = z.object({
  displayName: z.string().trim().min(1, "Give the workout a name").max(80),
  activity: z.literal("swimming"),
  location: locationSchema,
  /** Unit for every distance in the workout; goals also carry it, matching WorkoutKit. */
  distanceUnit: lengthUnitSchema,
  /** Pool length in `distanceUnit`. Only meaningful for pool workouts. */
  poolLength: z.number().positive().max(100).optional(),
  warmup: workoutStepSchema.optional(),
  blocks: z.array(intervalBlockSchema).max(50),
  cooldown: workoutStepSchema.optional(),
  notes: optionalText(2000),
});
export type WorkoutContent = z.infer<typeof workoutContentSchema>;

export type Workout = WorkoutContent & {
  id: string;
  schemaVersion: typeof SCHEMA_VERSION;
  /** Incremented on every save; used for optimistic concurrency. */
  version: number;
  createdAt: string;
  updatedAt: string;
};

export const workoutIdSchema = z.uuid();

/** The user-editable part of a stored workout. */
export function contentOf(w: Workout): WorkoutContent {
  const { displayName, activity, location, distanceUnit, poolLength, warmup, blocks, cooldown, notes } = w;
  return { displayName, activity, location, distanceUnit, poolLength, warmup, blocks, cooldown, notes };
}
