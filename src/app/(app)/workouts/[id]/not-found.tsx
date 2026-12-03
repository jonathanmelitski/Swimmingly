import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";

export default function WorkoutNotFound() {
  return (
    <>
      <PageHeader>
        <span className="font-heading text-lg font-semibold">Workout not found</span>
      </PageHeader>
      <div className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-4 py-12 md:px-8">
        <p className="text-muted-foreground">This workout doesn’t exist, or it was deleted.</p>
        <Button asChild variant="outline">
          <Link href="/workouts">Back to workouts</Link>
        </Button>
      </div>
    </>
  );
}
