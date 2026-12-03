import Link from "next/link";
import { Suspense } from "react";
import { ListIcon } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { LaneMark } from "./lane-mark";
import { NavLink } from "./nav-link";
import { NewWorkoutButton } from "./new-workout-button";
import { RecentWorkouts, RecentWorkoutsSkeleton } from "./recent-workouts";
import { UserMenu } from "./user-menu";

export function AppSidebar() {
  return (
    <Sidebar>
      <SidebarHeader className="gap-3 px-3 pt-4">
        <Link href="/workouts" className="flex items-center gap-2.5 px-1">
          <LaneMark className="h-2.5 w-11" />
          <span className="font-heading text-xl font-semibold tracking-tight">Swimmingly</span>
        </Link>
        <NewWorkoutButton className="w-full" />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <NavLink href="/workouts">
                  <ListIcon />
                  <span>All workouts</span>
                </NavLink>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Recent</SidebarGroupLabel>
          <SidebarGroupContent>
            <Suspense fallback={<RecentWorkoutsSkeleton />}>
              <RecentWorkouts />
            </Suspense>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <Suspense>
          <UserMenu />
        </Suspense>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
