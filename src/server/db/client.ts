import "server-only";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { getUserCredentials } from "@/server/aws/credentials";
import { AWS_REGION, requireEnv } from "@/server/env";
import { requireUser } from "@/server/session";

export async function userTable() {
  const { user, idToken } = await requireUser();
  const credentials = await getUserCredentials(user.id, idToken);
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: AWS_REGION, credentials }), {
    marshallOptions: { removeUndefinedValues: true },
  });
  return { doc, table: requireEnv("DYNAMODB_TABLE"), pk: `USER#${user.id}` };
}
