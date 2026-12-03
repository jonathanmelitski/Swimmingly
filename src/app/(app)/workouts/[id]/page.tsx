import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/app/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkoutEditor } from "@/components/workout/workout-editor";
import { workoutIdSchema } from "@/lib/workout/schema";
import { getWorkout } from "@/server/db/workouts";

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!workoutIdSchema.safeParse(id).success) notFound();
  const workout = await getWorkout(id);
  if (!workout) notFound();
  // Keyed by id so moving between workouts resets editor state; saves keep it.
  return <WorkoutEditor key={workout.id} initial={workout} />;
}

function EditorSkeleton() {
  return (
    <div className="flex flex-1">
      <div className="flex-1">
        <PageHeader>
          <Skeleton className="h-5 w-48" />
        </PageHeader>
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 md:px-8">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-14 w-1/2" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </div>
      <div className="hidden w-[22rem] border-l bg-card lg:block" />
    </div>
  );
}

export default function WorkoutPage({ params }: PageProps<"/workouts/[id]">) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}
