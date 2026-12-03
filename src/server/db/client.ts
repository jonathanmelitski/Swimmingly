import "server-only";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { getUserCredentials } from "@/server/aws/credentials";
import { env } from "@/server/env";
import { requireUser } from "@/server/session";

/**
 * A DynamoDB client acting as the signed-in user, plus that user's partition key.
 * Every repository function starts here; there is no other way to reach the table.
 */
export async function userTable() {
  const { user, idToken } = await requireUser();
  const credentials = await getUserCredentials(user.id, idToken);
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: env.region, credentials }), {
    marshallOptions: { removeUndefinedValues: true },
  });
  return { doc, table: env.table, pk: `USER#${user.id}` };
}
