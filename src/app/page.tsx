import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@/auth";
import { LaneMark } from "@/components/app/lane-mark";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/server/auth-actions";

function SignInButton() {
  return (
    <form action={signInWithGoogle}>
      <Button type="submit" size="lg" className="h-11 px-5 text-base">
        Sign in with Google
      </Button>
    </form>
  );
}

async function AuthCta() {
  const session = await auth();
  if (session?.user && session.idToken && !session.error) {
    return (
      <Button asChild size="lg" className="h-11 px-5 text-base">
        <Link href="/workouts">Open your workouts</Link>
      </Button>
    );
  }
  return <SignInButton />;
}

/** A sample set, set in the same notation the editor uses. */
const SAMPLE = [
  { reps: "", line: "400 Choice", rail: "bg-sun" },
  { reps: "8 ×", line: "100 Free @ 1:30", rail: "bg-work" },
  { reps: "4 ×", line: "50 Kick @ 1:00", rail: "bg-work" },
  { reps: "", line: "0:30 Rest", rail: "bg-shallow" },
  { reps: "", line: "200 Easy", rail: "bg-dusk" },
];

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="grid w-full max-w-4xl items-center gap-12 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col items-start gap-6">
          <LaneMark className="h-3 w-14" />
          <h1 className="font-heading text-5xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
            Write the set. Swim the set.
          </h1>
          <p className="max-w-md text-lg text-muted-foreground">
            Plan pool workouts with warm-ups, repeats and send-offs, then take them to the water.
          </p>
          <Suspense fallback={<SignInButton />}>
            <AuthCta />
          </Suspense>
        </div>
        <ol aria-label="Example workout" className="w-full rounded-xl border bg-card p-5 md:w-72">
          {SAMPLE.map((s, i) => (
            <li key={i} className="flex items-stretch gap-3 py-1.5">
              <span className={`w-1 rounded-full ${s.rail}`} />
              <span className="figures w-8 text-right text-lg font-semibold text-muted-foreground">{s.reps}</span>
              <span className="figures text-lg font-medium">{s.line}</span>
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}
