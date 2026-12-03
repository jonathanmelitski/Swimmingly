import type { Metadata } from "next";
import { Suspense } from "react";
import { NewWorkoutButton } from "@/components/app/new-workout-button";
import { PageHeader } from "@/components/app/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkoutTable } from "@/components/workout/workout-table";
import { listWorkouts } from "@/server/db/workouts";

export const metadata: Metadata = { title: "Workouts" };

async function Library() {
  const workouts = await listWorkouts();
  if (workouts.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed bg-card p-8">
        <h2 className="font-heading text-2xl font-semibold">No workouts yet</h2>
        <p className="max-w-sm text-muted-foreground">
          Start with a warm-up, a main set and a cool-down. You can change everything after.
        </p>
        <NewWorkoutButton label="Create your first workout" />
      </div>
    );
  }
  return <WorkoutTable workouts={workouts} />;
}

export default function WorkoutsPage() {
  return (
    <>
      <PageHeader actions={<NewWorkoutButton className="md:hidden" label="New" />}>
        <h1 className="font-heading text-lg font-semibold">Workouts</h1>
      </PageHeader>
      <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
          <Library />
        </Suspense>
      </div>
    </>
  );
}
