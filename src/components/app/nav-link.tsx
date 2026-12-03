"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { SidebarMenuButton } from "@/components/ui/sidebar";

type Props = { href: string; prefix?: boolean; children: React.ReactNode };

function NavLinkButton({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <SidebarMenuButton asChild isActive={active}>
      <Link href={href}>{children}</Link>
    </SidebarMenuButton>
  );
}

function ActiveNavLink({ href, prefix = false, children }: Props) {
  const pathname = usePathname();
  const active = prefix ? pathname === href || pathname.startsWith(`${href}/`) : pathname === href;
  return (
    <NavLinkButton href={href} active={active}>
      {children}
    </NavLinkButton>
  );
}

/**
 * Sidebar link that highlights itself for its route (and, with `prefix`, nested routes).
 * The pathname is runtime data, so the prerendered shell shows the link unhighlighted.
 */
export function NavLink(props: Props) {
  return (
    <Suspense
      fallback={
        <NavLinkButton href={props.href} active={false}>
          {props.children}
        </NavLinkButton>
      }
    >
      <ActiveNavLink {...props} />
    </Suspense>
  );
}
