"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { newWorkoutContent } from "@/lib/workout/edit";
import { contentOf, workoutContentSchema, workoutIdSchema, type Workout } from "@/lib/workout/schema";
import {
  createWorkout,
  deleteWorkout,
  getWorkout,
  saveWorkout,
  WorkoutConflictError,
} from "@/server/db/workouts";

export type SaveResult = { ok: true; workout: Workout } | { ok: false; error: string };

function invalidate() {
  // The sidebar's recent list and the library both read workouts.
  revalidatePath("/", "layout");
}

export async function createWorkoutAction() {
  const workout = await createWorkout(newWorkoutContent());
  invalidate();
  redirect(`/workouts/${workout.id}`);
}

export async function saveWorkoutAction(
  id: string,
  expectedVersion: number,
  content: unknown,
): Promise<SaveResult> {
  const parsedId = workoutIdSchema.safeParse(id);
  const version = z.number().int().positive().safeParse(expectedVersion);
  const parsed = workoutContentSchema.safeParse(content);
  if (!parsedId.success || !version.success) return { ok: false, error: "Invalid request." };
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Some fields are invalid." };
  }
  try {
    const workout = await saveWorkout(parsedId.data, version.data, parsed.data);
    invalidate();
    return { ok: true, workout };
  } catch (e) {
    if (e instanceof WorkoutConflictError) return { ok: false, error: e.message };
    throw e;
  }
}

export async function duplicateWorkoutAction(id: string) {
  const source = await getWorkout(workoutIdSchema.parse(id));
  if (!source) redirect("/workouts");
  const content = contentOf(source);
  const copy = await createWorkout({ ...content, displayName: `${content.displayName} copy`.slice(0, 80) });
  invalidate();
  redirect(`/workouts/${copy.id}`);
}

export async function deleteWorkoutAction(id: string) {
  await deleteWorkout(workoutIdSchema.parse(id));
  invalidate();
  redirect("/workouts");
}
