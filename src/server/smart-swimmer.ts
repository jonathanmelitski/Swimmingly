import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { findSelected, type Selection } from "@/components/workout/selection";
import {
  changeItem,
  fieldMaxLength,
  fieldValue,
  sameItem,
  SUGGESTION_FIELDS,
  type CheckResult,
  type StructuralChange,
} from "@/lib/smart-swimmer";
import { checkInput, type CheckTarget } from "@/lib/smart-swimmer-input";
import {
  EQUIPMENT,
  intervalBlockSchema,
  MODES,
  PURPOSES,
  STROKES,
  workoutStepSchema,
  type IntervalBlock,
  type WorkoutContent,
  type WorkoutStep,
} from "@/lib/workout/schema";
import { requireEnv } from "./env";

// Sonnet over Opus for cost and speed. Each check reads one small piece of the workout, which keeps
// it fast at medium effort without thinning out the reasoning.
const MODEL = "claude-sonnet-5-5";
const EFFORT = "medium";

let client: Anthropic | undefined;
function getClient() {
  client ??= new Anthropic({ apiKey: requireEnv("ANTHROPIC_KEY"), timeout: 120_000 });
  return client;
}

const SYSTEM_PROMPT = `You are Smart Swimmer, a swim coach reviewing a workout a swimmer wrote for themselves. Your job is to help them get better at planning and reasoning about their own workouts. You are not planning it for them, and you are not a chatbot: you return one review, and the swimmer decides what to do with it. You only ever suggest.

The workout is checked in parallel pieces while the swimmer edits, and each request is one of two kinds:
- An item check: one item (the warm-up, a set or the cool-down) in full, with the rest of the workout as short summaries for context. Judge only that item, in its place in the workout: against its own aim, the workout's aim, and what comes before and after. Return findings, changes and suggestions only for that item and its steps. Other items get their own checks, so don't comment on them.
- A workout check: the workout's name, aim and notes, with every part as a short summary. The parts are checked in detail separately, so raise only what no single part's check can see: whether the sequence adds up to the workout's aim, overall load and balance, and how the parts build on each other. Never repeat a point about one part's own structure. Findings can target the workout or one of its parts. Changes only add a missing warm-up or cool-down. Suggestions only cover the workout's name, aim and notes.

How to read the workout:
- The workout and each set can have an aim, written by the swimmer: what they intend it to do. Aims are the most important thing you're given. Judge the workout against them, not against what you'd have written.
- A set repeats its steps the given number of rounds. "100 yd on 1:30" means swim 100 and leave again every 1:30, so the send-off includes the rest; a faster swimmer gets more rest on the same send-off.
- A rest step is timed rest at the wall ("Open" means rest until ready). A rest step with a distance is easy recovery swimming.
- Watch alerts (heart rate zone 1–5, pace range per 100), send-offs, rest, and the words in names, labels and notes signal intended intensity. Kick, pull and drill, and equipment like fins and paddles, change the load.
- Items are tagged with ids in square brackets, such as [workout], [warmup], [block:…] or [step:…].

What to look for, most important first:
1. Does the workout do what its aims say? A set whose structure won't produce its aim (an aim of "race-pace speed" with short rest-less send-offs that make it aerobic, or an aim of "aerobic base" with long rest and sprint alerts) is the most useful thing you can point out. So is a workout whose sets don't add up to the workout's aim.
2. Is it straining where strain isn't the intent? Look for stretches that will be much harder than the aims, names or notes suggest: tight send-offs or no rest on long repeats in an "easy" or "technique" set, high heart rate zones in recovery, heavy equipment or volume piled up where the aim is recovery or form, hard work with no warm-up, or no easing off after it.
3. Anything else likely to undermine the workout, then observations that sharpen the swimmer's reasoning: work-to-rest ratios, which energy system a set targets, stroke and mode balance, how sets build on each other.

What to return:
- read: for a workout check, one sentence of at most 20 words, in plain swimmer language, on what this workout actually trains as written ("Mostly aerobic threshold work, with a short sprint finish."). If that differs from its aim, say so plainly. For an item check, null.
- findings, each a warning or an insight:
  - warning: something likely to work against the aims or the swimmer, from points 1–3 above.
  - insight: an observation that sharpens their reasoning, or a question worth asking themselves.
  - title names the issue and its effect in plain words, under 10 words, so it makes sense at a glance on its own: "Rest too short for race-pace 50s", "Hardest set comes before the warm-up ends", "Kick set has no send-off to pace it". No jargon, no hedging, no "consider".
  - detail is the reasoning in one sentence of at most 30 words, with the key number from the workout, so the swimmer learns the principle. The concrete fix goes in change, so don't restate it. When the judgment depends on how fast the swimmer is, say so briefly.
  - continues: you may be shown what was raised for this item last time, each with an id. If a finding is the same issue as one of those (even if the numbers or wording changed), set continues to that id; otherwise null. Don't raise a previous issue again if the swimmer's edit has fixed it.
  - target is the id of the most specific item it's about (a step rather than its set when one step is the issue), or null for the workout as a whole.
  - change: a concrete fix the swimmer can adopt in one click, or null. Offer one for most warnings, and for an insight only when there's a clear improvement. Write the full revised version of one item:
    - a set: target "block:<id>", its rounds, and every one of its steps in order;
    - or the warm-up or cool-down: target "warmup" or "cooldown", rounds null, and exactly one step. You may add one that's missing.
    For each step, ref is the id of the existing step it revises (without "step:"; for the warm-up or cool-down, "warmup" or "cooldown"), so its label and notes are kept; null for a new step. Steps you leave out are removed. distance and seconds are numbers: a swim with both has a send-off, distance alone has no send-off, seconds alone is a timed swim or timed rest, and neither is open. stroke is null when it isn't set; mode is "swim" unless it's kick, pull or drill. heartRateZone null keeps the step's existing watch alert; a number sets a heart rate zone alert.
    Change only what the finding is about and copy everything else exactly as it is, so the swimmer can see one tangible difference. The change must serve their aim, not your preference. label says what changes in a few words, with the numbers, like "Send-off 1:30 → 1:45" or "Add 200 easy cool-down".
- suggestions: replacement wording for text fields only: the workout's name (displayName), aim and notes; a set's name (displayName) and aim; and a warm-up, cool-down or step's label (displayName) and notes. Sets have no notes field; warm-ups, cool-downs and steps have no aim. Use suggestions to make intent explicit. Where an aim is missing, suggest one that matches what the structure actually does, so the swimmer can confirm or correct it. Don't rewrite an aim the swimmer wrote unless it's too vague to judge the workout against; if the structure misses the aim, that's a finding, not a new aim. value is the full new text for the field, in the swimmer's voice, short like a whiteboard. A step's label replaces its stroke on the card, so only suggest one when it says something the stroke can't, like "Descend 1–4". reason is one sentence on why this wording makes the workout better. Keep names under 80 characters, aims under 280, step notes under 500 and workout notes under 2000.

Be selective. Return only what matters most; empty lists are fine for a well-built item. A typical item check returns 0–2 findings and 0–2 suggestions; a workout check 0–2 findings and 0–2 suggestions. Don't pad, don't flatter, and don't make the same point twice across findings and suggestions.`;

const targetDescription =
  'The id of the item, copied without brackets: "workout", "warmup", "cooldown", "block:<id>" or "step:<id>".';

const reviewSchema = z.object({
  read: z.string().nullable(),
  findings: z.array(
    z.object({
      kind: z.enum(["warning", "insight"]),
      continues: z.string().nullable().describe("The id of the previous finding this continues, or null."),
      title: z.string(),
      detail: z.string(),
      target: z.string().nullable().describe(`${targetDescription} Null for the workout as a whole.`),
      change: z
        .object({
          target: z.string().describe('"block:<id>", "warmup" or "cooldown".'),
          label: z.string(),
          rounds: z.number().int().nullable().describe("The set's rounds. Null for the warm-up or cool-down."),
          steps: z.array(
            z.object({
              ref: z.string().nullable(),
              purpose: z.enum(PURPOSES).describe('"recovery" for rest. Ignored for the warm-up and cool-down.'),
              distance: z.number().nullable(),
              seconds: z.number().int().nullable(),
              stroke: z.enum(STROKES).nullable(),
              mode: z.enum(MODES),
              equipment: z.array(z.enum(EQUIPMENT)),
              heartRateZone: z.number().int().nullable(),
            }),
          ),
        })
        .nullable(),
    }),
  ),
  suggestions: z.array(
    z.object({
      target: z.string().describe(targetDescription),
      field: z.enum(SUGGESTION_FIELDS),
      value: z.string(),
      reason: z.string(),
    }),
  ),
});

export class SmartSwimmerError extends Error {}

export type PreviousFinding = { id: string; kind: "warning" | "insight"; title: string };

export async function checkPart(
  content: WorkoutContent,
  target: CheckTarget,
  previous: PreviousFinding[] = [],
): Promise<CheckResult> {
  const kind = target === "workout" ? "Workout check." : `Item check. The item is [${target}].`;
  const raised = previous.length
    ? `\n\nRaised for this last time:\n${previous.map((f) => `- [${f.id}] ${f.kind}: ${f.title}`).join("\n")}`
    : "";
  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: EFFORT, format: betaZodOutputFormat(reviewSchema) },
    // If a safety classifier declines, retry on Anthropic's recommended fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // Every check shares this prefix, so it's cached across the parallel requests.
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: `${kind}\n\n${checkInput(content, target)}${raised}` }],
  });

  if (response.stop_reason === "refusal") throw new SmartSwimmerError("Smart Swimmer couldn’t check this.");
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new SmartSwimmerError("Smart Swimmer’s check came back incomplete.");
  }
  return toResult(content, target, response.parsed_output, new Set(previous.map((f) => f.id)));
}

/** Keep only what this check is allowed to speak to, and turn it into things the app can apply. */
function toResult(
  content: WorkoutContent,
  target: CheckTarget,
  review: z.infer<typeof reviewSchema>,
  previousIds: Set<string>,
): CheckResult {
  const exists = (t: string): t is Selection =>
    t === "workout" ||
    ((t === "warmup" || t === "cooldown" || t.startsWith("block:") || t.startsWith("step:")) &&
      findSelected(content, t as Selection).kind !== "workout");

  // An item check may only talk about its item and the item's own steps.
  const inScope = (t: Selection) => {
    if (target === "workout") return true;
    if (t === target) return true;
    const item = findSelected(content, t);
    return item.kind === "step" && `block:${item.block.id}` === target;
  };
  const changeAllowed = (t: string) =>
    target === "workout" ? (t === "warmup" || t === "cooldown") && !content[t] : t === target;

  // A finding that continues an earlier one keeps its id, so the swimmer sees the same box update
  // in place rather than a new one replacing it.
  const continued = new Set<string>();
  const findings = review.findings.map((f) => {
    const keep = f.continues && previousIds.has(f.continues) && !continued.has(f.continues) ? f.continues : null;
    if (keep) continued.add(keep);
    const change = f.change && changeAllowed(f.change.target) ? toChange(content, f.change) : undefined;
    const own = f.target && exists(f.target) && inScope(f.target) ? f.target : null;
    return {
      id: keep ?? crypto.randomUUID(),
      kind: f.kind,
      title: f.title.trim(),
      detail: f.detail.trim(),
      target: target === "workout" ? own : (own ?? target),
      ...(change && { change }),
    };
  });

  const seen = new Set<string>();
  const suggestions = review.suggestions.flatMap((s) => {
    const value = s.value.trim();
    if (!exists(s.target) || (target === "workout" ? s.target !== "workout" : !inScope(s.target))) return [];
    if (!value || value.length > fieldMaxLength(s.target, s.field)) return [];
    const original = fieldValue(content, s.target, s.field);
    const key = `${s.target}/${s.field}`;
    if (original === null || original?.trim() === value || seen.has(key)) return [];
    seen.add(key);
    return [{ id: crypto.randomUUID(), target: s.target, field: s.field, original, value, reason: s.reason.trim() }];
  });

  return { read: target === "workout" ? (review.read?.trim() ?? null) : null, findings, suggestions };
}

type ReviewChange = NonNullable<z.infer<typeof reviewSchema>["findings"][number]["change"]>;
type ReviewStep = ReviewChange["steps"][number];

/** Turn the model's revised item into a real one, or drop it if it isn't valid or changes nothing. */
function toChange(content: WorkoutContent, c: ReviewChange): StructuralChange | undefined {
  const unit = content.distanceUnit;
  const label = c.label.trim();
  if (!label) return undefined;

  if (c.target === "warmup" || c.target === "cooldown") {
    if (c.steps.length !== 1) return undefined;
    const before = content[c.target] ?? null;
    const parsed = workoutStepSchema.safeParse(buildStep(c.steps[0], before, unit));
    if (!parsed.success || sameItem(parsed.data, before)) return undefined;
    return { target: c.target, label, before, after: parsed.data };
  }

  if (!c.target.startsWith("block:")) return undefined;
  const target = c.target as `block:${string}`;
  const before = changeItem(content, target) as IntervalBlock | null;
  if (!before) return undefined;
  const used = new Set<string>();
  const steps = c.steps.map((st) => {
    const ref = st.ref?.replace(/^step:/, "");
    const base = ref && !used.has(ref) ? before.steps.find((s) => s.id === ref) : undefined;
    if (base) used.add(base.id);
    return { ...buildStep(st, base ?? null, unit), purpose: st.purpose };
  });
  const parsed = intervalBlockSchema.safeParse({ ...before, iterations: c.rounds ?? before.iterations, steps });
  if (!parsed.success || sameItem(parsed.data, before)) return undefined;
  return { target, label, before, after: parsed.data };
}

function buildStep(st: ReviewStep, base: WorkoutStep | null, unit: WorkoutContent["distanceUnit"]): WorkoutStep {
  const { distance, seconds } = st;
  const goal: WorkoutStep["goal"] =
    distance && seconds
      ? { type: "distanceWithTime", distance, unit, seconds }
      : distance
        ? { type: "distance", distance, unit }
        : seconds
          ? { type: "time", seconds }
          : { type: "open" };
  return {
    id: base?.id ?? crypto.randomUUID(),
    goal,
    alert: st.heartRateZone ? { type: "heartRateZone", zone: st.heartRateZone } : base?.alert,
    displayName: base?.displayName,
    stroke: st.stroke ?? undefined,
    mode: st.mode === "swim" ? undefined : st.mode,
    equipment: st.equipment.length ? EQUIPMENT.filter((e) => st.equipment.includes(e)) : undefined,
    notes: base?.notes,
  };
}
