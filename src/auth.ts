import NextAuth from "next-auth";
import type { JWT } from "next-auth/jwt";
import Cognito from "next-auth/providers/cognito";

const REFRESH_LEEWAY_SECONDS = 60;

// Returns null when the session can't be renewed; Auth.js then deletes the session cookie,
// so an expired login falls back to signed-out instead of retrying the refresh on every request.
async function refreshIdToken(token: JWT): Promise<JWT | null> {
  if (!token.refreshToken) return null;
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
      refreshToken: body.refresh_token ?? token.refreshToken,
      expiresAt: Math.floor(Date.now() / 1000) + body.expires_in,
      error: undefined,
    };
  } catch (error) {
    console.error("[auth] refresh failed; clearing session", error);
    return null;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Cognito({
      // Cognito adds a nonce to federated ID tokens even when none was sent, so always send one.
      checks: ["pkce", "state", "nonce"],
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/" },
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account && profile?.sub) {
        return {
          ...token,
          userId: profile.sub,
          idToken: account.id_token!,
          refreshToken: account.refresh_token,
          expiresAt: account.expires_at ?? Math.floor(Date.now() / 1000) + 3600,
        };
      }
      // Sessions from before a schema change (or a refresh failure) can't be trusted: drop them.
      if (!token.idToken || !token.expiresAt || token.error) return null;
      if (Date.now() / 1000 < token.expiresAt - REFRESH_LEEWAY_SECONDS) return token;
      return refreshIdToken(token);
    },
    session({ session, token }) {
      session.user.id = token.userId;
      // Visible to the user's own browser too; it only unlocks their own DynamoDB partition.
      session.idToken = token.idToken;
      session.error = token.error;
      return session;
    },
    authorized({ auth, request }) {
      if (request.nextUrl.pathname === "/" || request.nextUrl.pathname === "/auth/expired") return true;
      return !!auth?.user && !!auth.idToken && !auth.error;
    },
  },
});
