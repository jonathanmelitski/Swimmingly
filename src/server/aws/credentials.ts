import "server-only";
import {
  CognitoIdentityClient,
  GetCredentialsForIdentityCommand,
  GetIdCommand,
} from "@aws-sdk/client-cognito-identity";
import type { AwsCredentialIdentity } from "@aws-sdk/types";
import { env } from "@/server/env";

/**
 * Per-user AWS credentials from the Cognito Identity Pool.
 *
 * The pool trades a user's Cognito ID token for short-lived credentials on the
 * `swimmingly-dev-user-data` role, tagged with `userId = <Cognito sub>`. That role's
 * policy only allows DynamoDB items whose partition key is `USER#<userId>`, so a bug in
 * this app can't read or write another user's rows: DynamoDB rejects the request.
 *
 * The app itself holds no DynamoDB permissions. Cognito Identity's GetId and
 * GetCredentialsForIdentity calls are authorized by the ID token alone.
 */

const cognito = new CognitoIdentityClient({ region: env.region });

type CacheEntry = { identityId: string; credentials: AwsCredentialIdentity };
const cache = new Map<string, CacheEntry>();
const MAX_CACHE = 1_000;
/** Treat credentials as expired a bit early so a request never starts with stale ones. */
const EXPIRY_MARGIN_MS = 5 * 60 * 1000;

export async function getUserCredentials(
  userId: string,
  idToken: string,
): Promise<AwsCredentialIdentity> {
  const hit = cache.get(userId);
  if (hit?.credentials.expiration && hit.credentials.expiration.getTime() - EXPIRY_MARGIN_MS > Date.now()) {
    return hit.credentials;
  }

  const logins = { [`cognito-idp.${env.region}.amazonaws.com/${env.userPoolId}`]: idToken };
  const identityId =
    hit?.identityId ??
    (await cognito.send(new GetIdCommand({ IdentityPoolId: env.identityPoolId, Logins: logins })))
      .IdentityId;
  if (!identityId) throw new Error("Cognito Identity returned no identity id");

  const { Credentials: c } = await cognito.send(
    new GetCredentialsForIdentityCommand({ IdentityId: identityId, Logins: logins }),
  );
  if (!c?.AccessKeyId || !c.SecretKey || !c.SessionToken) {
    throw new Error("Cognito Identity returned no credentials");
  }
  const credentials: AwsCredentialIdentity = {
    accessKeyId: c.AccessKeyId,
    secretAccessKey: c.SecretKey,
    sessionToken: c.SessionToken,
    expiration: c.Expiration,
  };

  if (cache.size >= MAX_CACHE) cache.clear();
  cache.set(userId, { identityId, credentials });
  return credentials;
}
