import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * Use this instead of `auth()` in Server Components. With Partial Prefetching, cookies resolve
 * during the runtime prerender, and `auth()` then re-encrypts the session JWT (and may refresh it),
 * which reads `crypto.getRandomValues()`. `io()` keeps that work out of the prerender.
 */
export async function getSession() {
  await io();
  return auth();
}

export async function requireUser() {
  const session = await getSession();
  if (!session?.user?.id || !session.idToken || session.error) redirect("/");
  return { user: session.user, idToken: session.idToken };
}
