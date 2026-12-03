import type {
  Alert,
  Equipment,
  Goal,
  IntervalBlock,
  LengthUnit,
  Location,
  Mode,
  Stroke,
  WorkoutContent,
  WorkoutStep,
} from "./schema";

export const STROKE_LABELS: Record<Stroke, string> = {
  free: "Free",
  back: "Back",
  breast: "Breast",
  fly: "Fly",
  im: "IM",
  choice: "Choice",
};

export const MODE_LABELS: Record<Mode, string> = {
  swim: "Swim",
  kick: "Kick",
  pull: "Pull",
  drill: "Drill",
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  fins: "Fins",
  paddles: "Paddles",
  pullBuoy: "Pull buoy",
  kickboard: "Kickboard",
  snorkel: "Snorkel",
};

export const LOCATION_LABELS: Record<Location, string> = {
  pool: "Pool",
  openWater: "Open water",
};

/** 90 -> "1:30", 3725 -> "1:02:05". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** "1:30" -> 90, "1:02:05" -> 3725, "45" -> 45. Returns undefined for anything else. */
export function parseDuration(input: string): number | undefined {
  const trimmed = input.trim();
  if (!trimmed) return undefined;
  if (!/^\d+(:\d{1,2}){0,2}$/.test(trimmed)) return undefined;
  const parts = trimmed.split(":").map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return undefined;
  const total = parts.reduce((acc, p) => acc * 60 + p, 0);
  return total > 0 ? total : undefined;
}

export function formatDistance(distance: number, unit: LengthUnit): string {
  return `${distance.toLocaleString("en-US")} ${unit}`;
}

/** What the swimmer does, e.g. "Free kick" or "Choice". */
export function describeStroke(step: Pick<WorkoutStep, "stroke" | "mode">): string | undefined {
  const stroke = step.stroke ? STROKE_LABELS[step.stroke] : undefined;
  const mode = step.mode && step.mode !== "swim" ? MODE_LABELS[step.mode].toLowerCase() : undefined;
  if (stroke && mode) return `${stroke} ${mode}`;
  if (mode) return mode[0].toUpperCase() + mode.slice(1);
  return stroke;
}

/**
 * Pool-deck notation for one step, split so the UI can style the figures:
 *   distance goal      -> { figure: "100", text: "Free" }
 *   send-off           -> { figure: "100", text: "Free", sendOff: "1:30" }
 *   time goal          -> { figure: "3:00", text: "Choice" }
 *   open               -> { figure: undefined, text: "Open" }
 */
export function stepNotation(step: WorkoutStep): {
  figure?: string;
  text: string;
  sendOff?: string;
} {
  const what = step.displayName ?? describeStroke(step);
  const g = step.goal;
  switch (g.type) {
    case "distance":
      return { figure: g.distance.toLocaleString("en-US"), text: what ?? "" };
    case "distanceWithTime":
      return {
        figure: g.distance.toLocaleString("en-US"),
        text: what ?? "",
        sendOff: formatDuration(g.seconds),
      };
    case "time":
      return { figure: formatDuration(g.seconds), text: what ?? "" };
    case "open":
      return { text: what ?? "Open" };
  }
}

export function describeGoal(goal: Goal): string {
  switch (goal.type) {
    case "open":
      return "Open";
    case "distance":
      return formatDistance(goal.distance, goal.unit);
    case "time":
      return formatDuration(goal.seconds);
    case "distanceWithTime":
      return `${formatDistance(goal.distance, goal.unit)} on ${formatDuration(goal.seconds)}`;
  }
}

export function describeAlert(alert: Alert): string {
  switch (alert.type) {
    case "heartRateZone":
      return `Heart rate zone ${alert.zone}`;
    case "paceRange":
      return `Pace ${formatDuration(alert.fastSecondsPer100)}–${formatDuration(alert.slowSecondsPer100)} /100 ${alert.unit}`;
  }
}

// --- Totals --------------------------------------------------------------------

function goalDistance(goal: Goal): number {
  return goal.type === "distance" || goal.type === "distanceWithTime" ? goal.distance : 0;
}

function goalSeconds(goal: Goal): number | undefined {
  if (goal.type === "time" || goal.type === "distanceWithTime") return goal.seconds;
  return undefined;
}

export type Totals = {
  distance: number;
  /** Sum of every step with a known duration (time goals and send-offs). */
  seconds: number;
  /** True when some steps have no duration, so `seconds` is a lower bound. */
  hasUntimedSteps: boolean;
};

function addStep(t: Totals, step: WorkoutStep, times = 1) {
  t.distance += goalDistance(step.goal) * times;
  const s = goalSeconds(step.goal);
  if (s === undefined) t.hasUntimedSteps = true;
  else t.seconds += s * times;
}

export function blockTotals(block: IntervalBlock): Totals {
  const t: Totals = { distance: 0, seconds: 0, hasUntimedSteps: false };
  for (const step of block.steps) addStep(t, step, block.iterations);
  return t;
}

export function workoutTotals(w: Pick<WorkoutContent, "warmup" | "blocks" | "cooldown">): Totals {
  const t: Totals = { distance: 0, seconds: 0, hasUntimedSteps: false };
  if (w.warmup) addStep(t, w.warmup);
  for (const block of w.blocks) {
    const b = blockTotals(block);
    t.distance += b.distance;
    t.seconds += b.seconds;
    t.hasUntimedSteps ||= b.hasUntimedSteps;
  }
  if (w.cooldown) addStep(t, w.cooldown);
  return t;
}
