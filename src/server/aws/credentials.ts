import "server-only";
import {
  CognitoIdentityClient,
  GetCredentialsForIdentityCommand,
  GetIdCommand,
} from "@aws-sdk/client-cognito-identity";
import type { AwsCredentialIdentity } from "@aws-sdk/types";
import { AWS_REGION, requireEnv } from "@/server/env";

// The app has no DynamoDB access of its own: these credentials are limited by IAM to PK = USER#<sub>.
const cognito = new CognitoIdentityClient({ region: AWS_REGION });
const cache = new Map<string, AwsCredentialIdentity>();
const FIVE_MINUTES = 5 * 60 * 1000;

export async function getUserCredentials(userId: string, idToken: string): Promise<AwsCredentialIdentity> {
  const cached = cache.get(userId);
  if (cached?.expiration && cached.expiration.getTime() - FIVE_MINUTES > Date.now()) return cached;

  const logins = { [`cognito-idp.${AWS_REGION}.amazonaws.com/${requireEnv("COGNITO_USER_POOL_ID")}`]: idToken };
  const { IdentityId } = await cognito.send(
    new GetIdCommand({ IdentityPoolId: requireEnv("COGNITO_IDENTITY_POOL_ID"), Logins: logins }),
  );
  const { Credentials } = await cognito.send(new GetCredentialsForIdentityCommand({ IdentityId, Logins: logins }));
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
