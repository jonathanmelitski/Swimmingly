/**
 * Purpose colors for the set sheet. Literal class names so Tailwind can see them.
 *   sun = warm-up, work = work interval, shallow = recovery, dusk = cool-down
 */
export type Tone = "sun" | "work" | "shallow" | "dusk";

export const TONE: Record<Tone, { rail: string; tint: string; text: string }> = {
  sun: { rail: "bg-sun", tint: "bg-sun-tint", text: "text-sun" },
  work: { rail: "bg-work", tint: "bg-work-tint", text: "text-work" },
  shallow: { rail: "bg-shallow", tint: "bg-shallow-tint", text: "text-shallow" },
  dusk: { rail: "bg-dusk", tint: "bg-dusk-tint", text: "text-dusk" },
};
