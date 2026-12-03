import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * The single entry point for "who is this request?" in server code.
 * Redirects to the sign-in page when there's no usable session.
 */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id || !session.idToken || session.error) redirect("/");
  return { user: session.user, idToken: session.idToken };
}
