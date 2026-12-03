import "server-only";
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { workoutTotals, type Totals } from "@/lib/workout/format";
import {
  SCHEMA_VERSION,
  workoutContentSchema,
  type Location,
  type LengthUnit,
  type Workout,
  type WorkoutContent,
} from "@/lib/workout/schema";
import { userTable } from "./client";

/*
 * Item layout (single table):
 *   PK = USER#<cognito sub>     SK = WORKOUT#<uuid>
 *   ...WorkoutContent attributes, plus id, schemaVersion, version, createdAt, updatedAt
 *   summary = precomputed totals so the list view doesn't load every set
 */

const SK_PREFIX = "WORKOUT#";

export type WorkoutSummary = {
  id: string;
  displayName: string;
  location: Location;
  distanceUnit: LengthUnit;
  totals: Totals;
  blockCount: number;
  updatedAt: string;
};

export class WorkoutConflictError extends Error {
  constructor() {
    super("This workout was changed somewhere else. Reload to get the latest version.");
  }
}

function toItem(pk: string, w: Workout) {
  return {
    PK: pk,
    SK: SK_PREFIX + w.id,
    entity: "Workout",
    ...w,
    summary: { totals: workoutTotals(w), blockCount: w.blocks.length },
  };
}

function fromItem(item: Record<string, unknown>): Workout {
  // Rows are only written through this module, but parse anyway: the shape is the contract.
  const content = workoutContentSchema.parse(item);
  return {
    ...content,
    id: item.id as string,
    schemaVersion: SCHEMA_VERSION,
    version: item.version as number,
    createdAt: item.createdAt as string,
    updatedAt: item.updatedAt as string,
  };
}

export async function listWorkouts(): Promise<WorkoutSummary[]> {
  const { doc, table, pk } = await userTable();
  const items: Record<string, unknown>[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const res = await doc.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
        ExpressionAttributeValues: { ":pk": pk, ":sk": SK_PREFIX },
        ExpressionAttributeNames: { "#loc": "location" },
        ProjectionExpression: "id, displayName, #loc, distanceUnit, summary, updatedAt",
        ExclusiveStartKey,
      }),
    );
    items.push(...(res.Items ?? []));
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  return items
    .map((i) => {
      const summary = i.summary as { totals: Totals; blockCount: number };
      return {
        id: i.id as string,
        displayName: i.displayName as string,
        location: i.location as Location,
        distanceUnit: i.distanceUnit as LengthUnit,
        totals: summary.totals,
        blockCount: summary.blockCount,
        updatedAt: i.updatedAt as string,
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getWorkout(id: string): Promise<Workout | undefined> {
  const { doc, table, pk } = await userTable();
  const res = await doc.send(new GetCommand({ TableName: table, Key: { PK: pk, SK: SK_PREFIX + id } }));
  return res.Item ? fromItem(res.Item) : undefined;
}

export async function createWorkout(content: WorkoutContent): Promise<Workout> {
  const { doc, table, pk } = await userTable();
  const now = new Date().toISOString();
  const workout: Workout = {
    ...workoutContentSchema.parse(content),
    id: crypto.randomUUID(),
    schemaVersion: SCHEMA_VERSION,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  await doc.send(
    new PutCommand({
      TableName: table,
      Item: toItem(pk, workout),
      ConditionExpression: "attribute_not_exists(PK)",
    }),
  );
  return workout;
}

/** Replace a workout's content. Fails with WorkoutConflictError if `expectedVersion` is stale. */
export async function saveWorkout(
  id: string,
  expectedVersion: number,
  content: WorkoutContent,
): Promise<Workout> {
  const { doc, table, pk } = await userTable();
  const existing = await getWorkout(id);
  if (!existing) throw new WorkoutConflictError();
  const workout: Workout = {
    ...workoutContentSchema.parse(content),
    id,
    schemaVersion: SCHEMA_VERSION,
    version: expectedVersion + 1,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };
  try {
    await doc.send(
      new PutCommand({
        TableName: table,
        Item: toItem(pk, workout),
        ConditionExpression: "version = :expected",
        ExpressionAttributeValues: { ":expected": expectedVersion },
      }),
    );
  } catch (e) {
    if (e instanceof ConditionalCheckFailedException) throw new WorkoutConflictError();
    throw e;
  }
  return workout;
}

export async function deleteWorkout(id: string): Promise<void> {
  const { doc, table, pk } = await userTable();
  await doc.send(new DeleteCommand({ TableName: table, Key: { PK: pk, SK: SK_PREFIX + id } }));
}
