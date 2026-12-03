// Runs on every page request so that (1) signed-out users are sent to "/" (see `authorized`
// in src/auth.ts) and (2) a refreshed Cognito ID token is written back to the session cookie.
// This is a UX gate only — data access is enforced by IAM on the per-user credentials.
import { auth } from "@/auth";

export const proxy = auth;

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp)$).*)"],
};
