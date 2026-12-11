import Link from "next/link";
import { Suspense } from "react";
import { getSession } from "@/server/session";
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
  const session = await getSession();
  if (session?.user && session.idToken && !session.error) {
    return (
      <Button asChild size="lg" className="h-11 px-5 text-base">
        <Link href="/workouts">Open your workouts</Link>
      </Button>
    );
  }
  return <SignInButton />;
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16">
      <LaneMark className="h-6 w-28" />
      <h1 className="font-heading text-6xl font-semibold tracking-tight sm:text-7xl">Swimmingly</h1>
      <Suspense fallback={<SignInButton />}>
        <AuthCta />
      </Suspense>
    </main>
  );
}
