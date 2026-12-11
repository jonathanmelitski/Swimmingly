import "server-only";
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { workoutTotals, type Totals } from "@/lib/workout/format";
import {
  SCHEMA_VERSION,
  workoutContentSchema,
  type LengthUnit,
  type Location,
  type Workout,
  type WorkoutContent,
} from "@/lib/workout/schema";
import { userTable } from "./client";

const SK_PREFIX = "WORKOUT#";

export type WorkoutSummary = {
  id: string;
  displayName: string;
  location: Location;
  distanceUnit: LengthUnit;
  totals: Totals;
  updatedAt: string;
};

export class WorkoutConflictError extends Error {
  constructor() {
    super("This workout was changed somewhere else. Reload to get the latest version.");
  }
}

function toItem(pk: string, workout: Workout) {
  return { PK: pk, SK: SK_PREFIX + workout.id, ...workout, summary: { totals: workoutTotals(workout) } };
}

type Item = Record<string, unknown>;

// Forward-only migrations, keyed by the schema version they upgrade from. Old items are upgraded in
// memory on read and stored at the current version on their next save. Nothing is ever downgraded.
const MIGRATIONS: Record<number, (item: Item) => Item> = {
  1: (item) => item, // v2 added optional aims; v1 items are already valid.
};

const storedVersion = (item: Item) => (typeof item.schemaVersion === "number" ? item.schemaVersion : 1);

function migrate(item: Item): Item {
  let current = item;
  for (let v = storedVersion(item); v < SCHEMA_VERSION; v++) current = MIGRATIONS[v]?.(current) ?? current;
  return current;
}

export class WorkoutTooNewError extends Error {
  constructor() {
    super("This workout was saved by a newer version of Swimmingly. Reload the page before editing it.");
  }
}

function fromItem(raw: Item): Workout {
  const item = migrate(raw);
  return {
    ...workoutContentSchema.parse(item),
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
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await doc.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
        ExpressionAttributeValues: { ":pk": pk, ":sk": SK_PREFIX },
        ExpressionAttributeNames: { "#location": "location" },
        ProjectionExpression: "id, displayName, #location, distanceUnit, summary, updatedAt",
        ExclusiveStartKey: startKey,
      }),
    );
    items.push(...(page.Items ?? []));
    startKey = page.LastEvaluatedKey;
  } while (startKey);

  return items
    .map((item) => ({
      id: item.id as string,
      displayName: item.displayName as string,
      location: item.location as Location,
      distanceUnit: item.distanceUnit as LengthUnit,
      totals: (item.summary as { totals: Totals }).totals,
      updatedAt: item.updatedAt as string,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getWorkout(id: string): Promise<Workout | undefined> {
  const { doc, table, pk } = await userTable();
  const { Item } = await doc.send(new GetCommand({ TableName: table, Key: { PK: pk, SK: SK_PREFIX + id } }));
  return Item ? fromItem(Item) : undefined;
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
    new PutCommand({ TableName: table, Item: toItem(pk, workout), ConditionExpression: "attribute_not_exists(PK)" }),
  );
  return workout;
}

/** Returns the saved workout, and the one it replaced. */
export async function saveWorkout(
  id: string,
  expectedVersion: number,
  content: WorkoutContent,
): Promise<{ workout: Workout; previous: Workout }> {
  const { doc, table, pk } = await userTable();
  const { Item } = await doc.send(new GetCommand({ TableName: table, Key: { PK: pk, SK: SK_PREFIX + id } }));
  if (!Item) throw new WorkoutConflictError();
  // Saving with an older schema would strip fields this code doesn't know about.
  if (storedVersion(Item) > SCHEMA_VERSION) throw new WorkoutTooNewError();
  const existing = fromItem(Item);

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
  return { workout, previous: existing };
}

export async function deleteWorkout(id: string): Promise<void> {
  const { doc, table, pk } = await userTable();
  await doc.send(new DeleteCommand({ TableName: table, Key: { PK: pk, SK: SK_PREFIX + id } }));
}
