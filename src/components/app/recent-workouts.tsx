import { SidebarMenu, SidebarMenuItem } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistance } from "@/lib/workout/format";
import { listWorkouts } from "@/server/db/workouts";
import { NavLink } from "./nav-link";

const LIMIT = 8;

export async function RecentWorkouts() {
  const workouts = (await listWorkouts()).slice(0, LIMIT);
  if (workouts.length === 0) {
    return <p className="px-2 text-xs text-muted-foreground">Workouts you edit show up here.</p>;
  }
  return (
    <SidebarMenu>
      {workouts.map((w) => (
        <SidebarMenuItem key={w.id}>
          <NavLink href={`/workouts/${w.id}`}>
            <span className="min-w-0 flex-1 truncate">{w.displayName}</span>
            <span className="figures ml-auto shrink-0 text-xs text-muted-foreground">
              {formatDistance(w.totals.distance, w.distanceUnit)}
            </span>
          </NavLink>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

export function RecentWorkoutsSkeleton() {
  return (
    <SidebarMenu>
      {/* Fixed widths: random ones would break prerendering. */}
      {["70%", "55%", "80%", "60%"].map((width, i) => (
        <SidebarMenuItem key={i} className="flex h-8 items-center px-2">
          <Skeleton className="h-4" style={{ width }} />
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}
