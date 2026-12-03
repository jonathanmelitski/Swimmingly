import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      /** Cognito user pool `sub` — the stable user id every DynamoDB item is keyed on. */
      id: string;
    } & DefaultSession["user"];
    /** Cognito ID token, exchanged server-side for per-user AWS credentials. */
    idToken: string;
    error?: "RefreshTokenError";
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    userId: string;
    idToken: string;
    refreshToken?: string;
    /** ID token expiry, epoch seconds. */
    expiresAt: number;
    error?: "RefreshTokenError";
  }
}
