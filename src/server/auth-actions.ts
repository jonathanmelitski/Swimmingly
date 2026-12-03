"use server";

import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";

export async function signInWithGoogle() {
  // identity_provider=Google skips Cognito's provider chooser and goes straight to Google.
  await signIn("cognito", { redirectTo: "/workouts" }, { identity_provider: "Google" });
}

export async function signOutEverywhere() {
  // Clear the Auth.js cookie, then end the Cognito session too — otherwise the
  // next sign-in silently reuses it.
  await signOut({ redirect: false });
  const url = new URL("/logout", process.env.COGNITO_DOMAIN);
  url.searchParams.set("client_id", process.env.AUTH_COGNITO_ID!);
  url.searchParams.set("logout_uri", process.env.AUTH_URL ?? "http://localhost:3000");
  redirect(url.toString());
}
