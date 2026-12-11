import { signOut } from "@/auth";

// Reached when AWS rejects the session's ID token even though it hasn't expired (with
// ServerSideTokenCheck on, a revoked token fails this way). Server Components can't delete
// cookies, so they redirect here to end the session.
export async function GET() {
  await signOut({ redirectTo: "/" });
}
