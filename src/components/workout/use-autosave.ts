import { useEffect, useRef, useState } from "react";
import { saveWorkoutAction } from "@/app/(app)/workouts/actions";
import { contentOf, workoutContentSchema, type Workout, type WorkoutContent } from "@/lib/workout/schema";

const THROTTLE_MS = 1000;

/**
 * Saves the workout in the background, at most once a second while it's being edited.
 *
 * "Saved" is tracked against the exact content that was sent, not the server's parsed copy, so the
 * editor's content is never replaced mid-typing (the server trims text, for one).
 */
export function useAutosave(initial: Workout, content: WorkoutContent) {
  const [saved, setSaved] = useState(initial);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(contentOf(initial)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ json: string; message: string } | null>(null);
  const lastSaveAt = useRef(0);

  const json = JSON.stringify(content);
  const dirty = json !== savedJson;
  const parsed = workoutContentSchema.safeParse(content);
  const invalidReason = parsed.success ? null : (parsed.error.issues[0]?.message ?? "Some fields are invalid.");
  // A failed save isn't retried until the content changes again, or the swimmer asks.
  const blocked = error?.json === json;

  async function saveNow(snapshot: WorkoutContent) {
    const snapshotJson = JSON.stringify(snapshot);
    lastSaveAt.current = Date.now();
    setSaving(true);
    try {
      const result = await saveWorkoutAction(saved.id, saved.version, snapshot);
      if (result.ok) {
        setSaved(result.workout);
        setSavedJson(snapshotJson);
        setError(null);
      } else {
        setError({ json: snapshotJson, message: result.error });
      }
    } catch {
      setError({ json: snapshotJson, message: "Couldn’t save. Check your connection." });
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!dirty || invalidReason || saving || blocked) return;
    const delay = Math.max(0, THROTTLE_MS - (Date.now() - lastSaveAt.current));
    const timer = setTimeout(() => void saveNow(content), delay);
    return () => clearTimeout(timer);
    // Re-runs on every edit and after every save; `content` is captured through `json`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json, savedJson, saving, blocked, invalidReason]);

  return {
    saved,
    dirty,
    saving,
    invalidReason: dirty ? invalidReason : null,
    error: blocked ? error.message : null,
    /** Save right away (⌘S, or retrying after an error). */
    flush() {
      if (!saving && dirty && !invalidReason) void saveNow(content);
    },
  };
}
