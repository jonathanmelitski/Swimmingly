import NextAuth from "next-auth";
import type { JWT } from "next-auth/jwt";
import Cognito from "next-auth/providers/cognito";

/** Refresh a little before the ID token actually expires. */
const REFRESH_LEEWAY_SECONDS = 60;

/**
 * Exchange the Cognito refresh token for a new ID token. The ID token is what the
 * server trades for per-user AWS credentials (see src/server/aws/credentials.ts),
 * so it has to stay fresh for as long as the session lives.
 */
async function refreshIdToken(token: JWT): Promise<JWT> {
  if (!token.refreshToken) return { ...token, error: "RefreshTokenError" };
  try {
    const clientId = process.env.AUTH_COGNITO_ID!;
    const basic = Buffer.from(`${clientId}:${process.env.AUTH_COGNITO_SECRET!}`).toString("base64");
    const res = await fetch(`${process.env.COGNITO_DOMAIN}/oauth2/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${basic}`,
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: clientId,
        refresh_token: token.refreshToken,
      }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? `Token refresh failed (${res.status})`);
    return {
      ...token,
      idToken: body.id_token,
      // Cognito only returns a new refresh token when rotation is enabled.
      refreshToken: body.refresh_token ?? token.refreshToken,
      expiresAt: Math.floor(Date.now() / 1000) + body.expires_in,
      error: undefined,
    };
  } catch (error) {
    console.error("[auth] refresh failed", error);
    return { ...token, error: "RefreshTokenError" };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Cognito({
      // Cognito puts a `nonce` in federated (Google) ID tokens even when none was requested,
      // which fails Auth.js's default "no nonce expected" validation. Sending our own nonce
      // makes Cognito echo it back so the check passes.
      checks: ["pkce", "state", "nonce"],
    }),
  ],
  // Cognito is the user store, so sessions live in an encrypted cookie — no DB adapter.
  session: { strategy: "jwt" },
  // Unauthenticated users hitting a protected route go to the home page, not the default Auth.js page.
  pages: { signIn: "/" },
  callbacks: {
    async jwt({ token, account, profile }) {
      // Initial sign-in: keep the Cognito tokens.
      if (account && profile?.sub) {
        return {
          ...token,
          userId: profile.sub,
          idToken: account.id_token!,
          refreshToken: account.refresh_token,
          expiresAt: account.expires_at ?? Math.floor(Date.now() / 1000) + 3600,
        };
      }
      if (Date.now() / 1000 < token.expiresAt - REFRESH_LEEWAY_SECONDS) return token;
      return refreshIdToken(token);
    },
    session({ session, token }) {
      session.user.id = token.userId;
      // The ID token is exposed to the session so the server can mint AWS credentials.
      // It also reaches the user's own browser via /api/auth/session; that's acceptable
      // because the credentials it unlocks are limited by IAM to the user's own partition.
      session.idToken = token.idToken;
      session.error = token.error;
      return session;
    },
    // Used by the proxy: return false to bounce unauthenticated requests to sign-in.
    authorized({ auth, request }) {
      if (request.nextUrl.pathname === "/") return true;
      return !!auth?.user && !!auth.idToken && !auth.error;
    },
  },
});
