import Anthropic from "@anthropic-ai/sdk";
import { auth } from "@/auth";
import type { CheckResponse } from "@/lib/smart-swimmer";
import { isCheckTarget } from "@/lib/smart-swimmer-input";
import { workoutContentSchema } from "@/lib/workout/schema";
import { z } from "zod";
import { checkPart, SmartSwimmerError } from "@/server/smart-swimmer";

const previousSchema = z
  .array(z.object({ id: z.string().max(64), kind: z.enum(["warning", "insight"]), title: z.string().max(200) }))
  .max(10)
  .catch([]);

// A route handler rather than a server action: the client sends one request per part of the
// workout at once, and server actions are dispatched one at a time.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.error) return reply({ ok: false, error: "Sign in again to use Smart Swimmer." }, 401);

  const body = (await request.json().catch(() => null)) as { content?: unknown; target?: unknown; previous?: unknown } | null;
  const parsed = workoutContentSchema.safeParse(body?.content);
  if (!parsed.success) return reply({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid workout." }, 400);
  const target = body?.target;
  if (typeof target !== "string" || !isCheckTarget(parsed.data, target)) {
    return reply({ ok: false, error: "That part of the workout no longer exists." }, 400);
  }

  try {
    return reply({ ok: true, result: await checkPart(parsed.data, target, previousSchema.parse(body?.previous ?? [])) });
  } catch (e) {
    if (e instanceof SmartSwimmerError) return reply({ ok: false, error: e.message }, 502);
    if (e instanceof Anthropic.RateLimitError) return reply({ ok: false, error: "Smart Swimmer is busy. Try again in a minute." }, 429);
    if (e instanceof Anthropic.APIError) {
      console.error("Smart Swimmer API error", e.status, e.message);
      return reply({ ok: false, error: "Smart Swimmer couldn’t be reached." }, 502);
    }
    throw e;
  }
}

const reply = (body: CheckResponse, status = 200) => Response.json(body, { status });
