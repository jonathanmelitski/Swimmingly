import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { usePersistentFlag } from "@/hooks/use-persistent-flag";
import {
  applyChange,
  changeIsCurrent,
  fieldValue,
  setField,
  type CheckResponse,
  type CheckResult,
  type Finding,
  type Suggestion,
} from "@/lib/smart-swimmer";
import { checkInput, checkTargets, type CheckTarget } from "@/lib/smart-swimmer-input";
import { workoutContentSchema, type WorkoutContent } from "@/lib/workout/schema";
import type { Selection } from "../selection";

export type SmartSwimmer = ReturnType<typeof useSmartSwimmer>;

/**
 * A finding as shown: which check it came from, whether its item has changed since (it's being
 * re-checked), and whether its suggested change still matches the item and can be applied.
 */
export type ShownFinding = Finding & { source: CheckTarget; outdated: boolean; changeCurrent: boolean };

const DEBOUNCE_MS = 1200;
const RESOLVED_MS = 4000;

type Entry = {
  /** The input this entry's result (or the check in flight) is for. */
  key: string;
  status: "checking" | "done" | "error";
  result?: CheckResult;
  error?: string;
};

/** Continuing findings keep their place; new ones go after them. Keeps boxes from jumping around. */
function keepOrder(prev: Finding[], next: Finding[]): Finding[] {
  const at = new Map(prev.map((f, i) => [f.id, i]));
  return [...next].sort((a, b) => (at.get(a.id) ?? Infinity) - (at.get(b.id) ?? Infinity));
}

/**
 * Smart Swimmer checks the workout proactively, in parallel pieces (see smart-swimmer-input.ts).
 * Shortly after an edit, every piece whose input changed is re-checked; the rest keep their
 * results. Until a re-check lands, that piece's findings are shown as potentially outdated.
 */
export function useSmartSwimmer(content: WorkoutContent, update: (fn: (w: WorkoutContent) => WorkoutContent) => void) {
  const [paused, setPausedFlag] = usePersistentFlag("swimmingly:smart-swimmer-paused");
  const [entries, setEntries] = useState<Partial<Record<CheckTarget, Entry>>>({});
  const [resolved, setResolved] = useState<ReadonlySet<string>>(new Set());
  const [recentlyResolved, setRecentlyResolved] = useState<Finding[]>([]);
  const [nonce, setNonce] = useState(0);
  const inflight = useRef(new Map<CheckTarget, { key: string; controller: AbortController }>());
  const checked = useRef(new Map<CheckTarget, string>());

  const valid = workoutContentSchema.safeParse(content);
  const invalidReason = valid.success ? null : (valid.error.issues[0]?.message ?? "Some fields are invalid.");
  const wanted = useMemo(() => new Map(checkTargets(content).map((t) => [t, checkInput(content, t)])), [content]);

  function start(t: CheckTarget, key: string, snapshot: WorkoutContent) {
    const controller = new AbortController();
    const prev = entries[t]?.result?.findings ?? [];
    inflight.current.set(t, { key, controller });
    setEntries((e) => ({ ...e, [t]: { ...e[t], key, status: "checking", error: undefined } }));

    const settle = (next: (prev: Entry | undefined) => Entry) => {
      if (inflight.current.get(t)?.controller !== controller) return false;
      inflight.current.delete(t);
      setEntries((e) => ({ ...e, [t]: next(e[t]) }));
      return true;
    };
    const fail = (error: string) => settle((prev) => ({ ...prev, key, status: "error", error }));

    fetch("/api/smart-swimmer/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: snapshot,
        target: t,
        previous: prev.map(({ id, kind, title }) => ({ id, kind, title })),
      }),
      signal: controller.signal,
    })
      .then((res) => res.json() as Promise<CheckResponse>)
      .then((res) => {
        if (!res.ok) return fail(res.error);
        const result = { ...res.result, findings: keepOrder(prev, res.result.findings) };
        if (settle(() => ({ key, status: "done", result }))) {
          checked.current.set(t, key);
          const kept = new Set(result.findings.map((f) => f.id));
          showResolved(prev.filter((f) => !kept.has(f.id) && !resolved.has(f.id)));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) fail("Couldn’t reach Smart Swimmer.");
      });
  }

  // Findings a re-check no longer raises show briefly as resolved, where they were.
  function showResolved(gone: Finding[]) {
    if (gone.length === 0) return;
    const ids = new Set(gone.map((f) => f.id));
    setRecentlyResolved((r) => [...r, ...gone]);
    setTimeout(() => setRecentlyResolved((r) => r.filter((f) => !ids.has(f.id))), RESOLVED_MS);
  }

  function abortAll() {
    for (const { controller } of inflight.current.values()) controller.abort();
    inflight.current.clear();
    setEntries((e) => {
      const next = { ...e };
      for (const [t, en] of Object.entries(e) as [CheckTarget, Entry][]) if (en.status === "checking") next[t] = { ...en, status: "done" };
      return next;
    });
  }

  useEffect(() => {
    if (paused || !valid.success) return;
    const snapshot = content;
    const firstRun = checked.current.size === 0 && inflight.current.size === 0;

    const run = () => {
      for (const [t, { controller }] of inflight.current) {
        if (wanted.has(t)) continue;
        controller.abort();
        inflight.current.delete(t);
      }
      for (const t of checked.current.keys()) if (!wanted.has(t)) checked.current.delete(t);
      setEntries((e) => Object.fromEntries(Object.entries(e).filter(([t]) => wanted.has(t as CheckTarget))));

      for (const [t, key] of wanted) {
        if (checked.current.get(t) === key || inflight.current.get(t)?.key === key) continue;
        inflight.current.get(t)?.controller.abort();
        start(t, key, snapshot);
      }
    };

    const timer = setTimeout(run, firstRun ? 0 : DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // `content` and `valid` are captured through `wanted`, which changes with them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, paused, nonce]);

  const targets = [...wanted.keys()];
  const current = (t: CheckTarget) => entries[t]?.key === wanted.get(t) && entries[t]?.status !== "checking";
  const resolve = (id: string) => setResolved((r) => new Set(r).add(id));

  const findings: ShownFinding[] = targets.flatMap((t) =>
    (entries[t]?.result?.findings ?? [])
      .filter((f) => !resolved.has(f.id))
      .map((f) => ({
        ...f,
        source: t,
        outdated: !current(t),
        // A change can be applied only while its item still looks the way it did when it was checked.
        changeCurrent: !!f.change && changeIsCurrent(content, f.change),
      })),
  );

  // A suggestion stays open until it's applied or dismissed, or until the swimmer rewrites the field themselves.
  const suggestions = targets.flatMap((t) =>
    (entries[t]?.result?.suggestions ?? []).filter(
      (s) => !resolved.has(s.id) && fieldValue(content, s.target, s.field) === s.original,
    ),
  );

  const active = !paused && valid.success;
  const pending = active ? targets.filter((t) => !current(t) && entries[t]?.status !== "error") : [];
  const errors = targets.flatMap((t) => (entries[t]?.status === "error" ? [{ target: t, error: entries[t]!.error! }] : []));

  return {
    paused,
    setPaused(next: boolean) {
      if (next) abortAll();
      setPausedFlag(next);
    },
    invalidReason,
    read: entries.workout?.result?.read ?? null,
    readOutdated: !current("workout"),
    hasResults: targets.some((t) => entries[t]?.result),
    pending,
    errors,
    findings,
    suggestions,
    suggestionsFor: (target: Selection) => suggestions.filter((s) => s.target === target),
    /** Findings to show inline beside an item. Workout-wide findings (null target) belong to "workout". */
    findingsFor: (target: Selection) => findings.filter((f) => (f.target ?? "workout") === target),
    /** Findings the latest re-check cleared, for a few seconds after it lands. */
    resolvedFor: (target: Selection) => recentlyResolved.filter((f) => (f.target ?? "workout") === target),
    recheck() {
      abortAll();
      checked.current.clear();
      setNonce((n) => n + 1);
    },
    retry: () => setNonce((n) => n + 1),
    apply(s: Suggestion) {
      update((w) => setField(w, s.target, s.field, s.value));
      resolve(s.id);
    },
    dismiss: (s: Suggestion) => resolve(s.id),
    dismissFinding: (f: Finding) => resolve(f.id),
    applyChange(f: Finding) {
      const change = f.change;
      if (!change) return;
      const before = content;
      update((w) => applyChange(w, change));
      resolve(f.id);
      toast(`Applied: ${change.label}`, {
        action: {
          label: "Undo",
          onClick: () => {
            update(() => before);
            setResolved((r) => {
              const next = new Set(r);
              next.delete(f.id);
              return next;
            });
          },
        },
      });
    },
  };
}
