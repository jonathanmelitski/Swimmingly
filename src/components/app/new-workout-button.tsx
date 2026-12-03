"use client";

import { PlusIcon } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { createWorkoutAction } from "@/app/(app)/workouts/actions";

function Submit({ className, label }: { className?: string; label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className={className} disabled={pending}>
      <PlusIcon data-icon="inline-start" />
      {pending ? "Creating…" : label}
    </Button>
  );
}

export function NewWorkoutButton({ className, label = "New workout" }: { className?: string; label?: string }) {
  return (
    <form action={createWorkoutAction}>
      <Submit className={className} label={label} />
    </form>
  );
}
