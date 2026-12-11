import "server-only";
import {
  CognitoIdentityClient,
  GetCredentialsForIdentityCommand,
  GetIdCommand,
} from "@aws-sdk/client-cognito-identity";
import type { AwsCredentialIdentity } from "@aws-sdk/types";
import { redirect } from "next/navigation";
import { AWS_REGION, requireEnv } from "@/server/env";

// The app has no DynamoDB access of its own: these credentials are limited by IAM to PK = USER#<sub>.
const cognito = new CognitoIdentityClient({ region: AWS_REGION });
const cache = new Map<string, AwsCredentialIdentity>();
const FIVE_MINUTES = 5 * 60 * 1000;

export async function getUserCredentials(userId: string, idToken: string): Promise<AwsCredentialIdentity> {
  const cached = cache.get(userId);
  if (cached?.expiration && cached.expiration.getTime() - FIVE_MINUTES > Date.now()) return cached;

  const logins = { [`cognito-idp.${AWS_REGION}.amazonaws.com/${requireEnv("COGNITO_USER_POOL_ID")}`]: idToken };
  let Credentials;
  try {
    const { IdentityId } = await cognito.send(
      new GetIdCommand({ IdentityPoolId: requireEnv("COGNITO_IDENTITY_POOL_ID"), Logins: logins }),
    );
    ({ Credentials } = await cognito.send(new GetCredentialsForIdentityCommand({ IdentityId, Logins: logins })));
  } catch (error) {
    // The ID token is unexpired by our clock but Cognito won't honor it (revoked, or rejected
    // by the identity pool's server-side check). The session is unusable: end it.
    if (error instanceof Error && error.name === "NotAuthorizedException") {
      cache.delete(userId);
      console.error("[auth] Cognito rejected the ID token; signing out", error.message, tokenClaims(idToken));
      redirect("/auth/expired");
    }
    throw error;
  }
  if (!Credentials?.AccessKeyId || !Credentials.SecretKey || !Credentials.SessionToken) {
    throw new Error("Cognito Identity returned no credentials");
  }

  const credentials = {
    accessKeyId: Credentials.AccessKeyId,
    secretAccessKey: Credentials.SecretKey,
    sessionToken: Credentials.SessionToken,
    expiration: Credentials.Expiration,
  };
  if (cache.size > 1000) cache.clear();
  cache.set(userId, credentials);
  return credentials;
}

// Non-secret claims, for diagnosing why Cognito rejected a token.
function tokenClaims(idToken: string) {
  try {
    const { iss, aud, token_use, iat, exp, auth_time } = JSON.parse(
      Buffer.from(idToken.split(".")[1], "base64url").toString(),
    );
    return { iss, aud, token_use, iat, exp, auth_time, now: Math.floor(Date.now() / 1000) };
  } catch {
    return { malformed: true };
  }
}
