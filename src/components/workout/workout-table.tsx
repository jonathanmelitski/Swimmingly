"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CopyIcon, MoreHorizontalIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDistance, formatDuration, LOCATION_LABELS } from "@/lib/workout/format";
import type { WorkoutSummary } from "@/server/db/workouts";
import { duplicateWorkoutAction } from "@/app/(app)/workouts/actions";
import { DeleteWorkoutDialog } from "./delete-workout-dialog";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export function WorkoutTable({ workouts }: { workouts: WorkoutSummary[] }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<WorkoutSummary | null>(null);
  const [, startTransition] = useTransition();

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Name</TableHead>
            <TableHead className="text-right">Distance</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Time</TableHead>
            <TableHead className="hidden md:table-cell">Where</TableHead>
            <TableHead className="hidden md:table-cell">Updated</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {workouts.map((w) => (
            <TableRow
              key={w.id}
              className="cursor-pointer"
              onClick={() => router.push(`/workouts/${w.id}`)}
            >
              <TableCell className="max-w-0 pl-4 font-medium">
                <Link
                  href={`/workouts/${w.id}`}
                  className="block truncate rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  onClick={(e) => e.stopPropagation()}
                >
                  {w.displayName}
                </Link>
              </TableCell>
              <TableCell className="figures text-right text-base">
                {formatDistance(w.totals.distance, w.distanceUnit)}
              </TableCell>
              <TableCell className="figures hidden text-right text-base text-muted-foreground sm:table-cell">
                {w.totals.seconds > 0 ? formatDuration(w.totals.seconds) : "—"}
                {w.totals.hasUntimedSteps && w.totals.seconds > 0 && "+"}
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">
                {LOCATION_LABELS[w.location]}
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">
                {dateFormat.format(new Date(w.updatedAt))}
              </TableCell>
              <TableCell onClick={(e) => e.stopPropagation()}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${w.displayName}`}>
                      <MoreHorizontalIcon />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => startTransition(() => duplicateWorkoutAction(w.id))}>
                      <CopyIcon />
                      Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(w)}>
                      <Trash2Icon />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <DeleteWorkoutDialog
        workout={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
      />
    </div>
  );
}
