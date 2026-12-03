import NextAuth from "next-auth";
import type { JWT } from "next-auth/jwt";
import Cognito from "next-auth/providers/cognito";

const REFRESH_LEEWAY_SECONDS = 60;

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
      if (request.nextUrl.pathname === "/") return true;
      return !!auth?.user && !!auth.idToken && !auth.error;
    },
  },
});
