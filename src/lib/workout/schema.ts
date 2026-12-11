import { z } from "zod";

// v2: optional `aim` on the workout and on each set. Every change is additive and optional, so
// older items still parse; `migrate` in the DB layer brings them up to date on read.
export const SCHEMA_VERSION = 2;

export const LENGTH_UNITS = ["yd", "m"] as const;
export const lengthUnitSchema = z.enum(LENGTH_UNITS);
export type LengthUnit = z.infer<typeof lengthUnitSchema>;

const id = z.string().min(1).max(64);
const distance = z.number().positive().max(100_000);
const seconds = z.number().int().positive().max(24 * 3600);
const optionalText = (max: number) => z.string().trim().min(1).max(max).optional();

export const goalSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("open") }),
  z.object({ type: z.literal("distance"), distance, unit: lengthUnitSchema }),
  z.object({ type: z.literal("time"), seconds }),
  z.object({ type: z.literal("distanceWithTime"), distance, unit: lengthUnitSchema, seconds }),
]);
export type Goal = z.infer<typeof goalSchema>;
export type GoalType = Goal["type"];

export const alertSchema = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("heartRateZone"), zone: z.number().int().min(1).max(5) }),
    z.object({
      type: z.literal("paceRange"),
      unit: lengthUnitSchema,
      fastSecondsPer100: seconds,
      slowSecondsPer100: seconds,
    }),
  ])
  .refine((a) => a.type !== "paceRange" || a.fastSecondsPer100 <= a.slowSecondsPer100, {
    message: "The fast pace must be quicker than the slow pace",
  });
export type Alert = z.infer<typeof alertSchema>;

export const STROKES = ["free", "back", "breast", "fly", "im", "choice"] as const;
export const strokeSchema = z.enum(STROKES);
export type Stroke = z.infer<typeof strokeSchema>;

export const MODES = ["swim", "kick", "pull", "drill"] as const;
export const modeSchema = z.enum(MODES);
export type Mode = z.infer<typeof modeSchema>;

export const EQUIPMENT = ["fins", "paddles", "pullBuoy", "kickboard", "snorkel"] as const;
export const equipmentSchema = z.enum(EQUIPMENT);
export type Equipment = z.infer<typeof equipmentSchema>;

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

export const AIM_MAX = 280;

export const intervalBlockSchema = z.object({
  id,
  displayName: optionalText(80),
  aim: optionalText(AIM_MAX),
  iterations: z.number().int().min(1).max(MAX_ITERATIONS),
  steps: z.array(intervalStepSchema).min(1).max(30),
});
export type IntervalBlock = z.infer<typeof intervalBlockSchema>;

export const LOCATIONS = ["pool", "openWater"] as const;
export const locationSchema = z.enum(LOCATIONS);
export type Location = z.infer<typeof locationSchema>;

export const workoutContentSchema = z.object({
  displayName: z.string().trim().min(1, "Give the workout a name").max(80),
  aim: optionalText(AIM_MAX),
  activity: z.literal("swimming"),
  location: locationSchema,
  distanceUnit: lengthUnitSchema,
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
  version: number;
  createdAt: string;
  updatedAt: string;
};

export const workoutIdSchema = z.uuid();

export function contentOf(w: Workout): WorkoutContent {
  const { displayName, aim, activity, location, distanceUnit, poolLength, warmup, blocks, cooldown, notes } = w;
  return { displayName, aim, activity, location, distanceUnit, poolLength, warmup, blocks, cooldown, notes };
}
