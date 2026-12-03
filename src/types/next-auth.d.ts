import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
    idToken: string;
    error?: "RefreshTokenError";
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    userId: string;
    idToken: string;
    refreshToken?: string;
    expiresAt: number;
    error?: "RefreshTokenError";
  }
}
