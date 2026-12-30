import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { Suspense } from "react";
import type { LucideIcon } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/shared/auth/lib/auth.types";

export function AdministrationLayout({
  user,
  tabs,
}: {
  user: User;
  tabs: ReadonlyArray<{ path: string; label: string; icon: LucideIcon }>;
}) {
  return (
    <div data-slot="administration-layout" className="grid min-w-0 gap-4">
      <header className="administration-toolbar flex min-w-0 flex-wrap items-end gap-x-4 gap-y-2 border-b">
        <ScrollableTabs>
          <nav
            aria-label="Administration sections"
            data-compact-workflow-tabs
            className="workflow-tab-bar"
          >
            {tabs.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={`/admin/${path}`}
                className="workflow-tab"
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </NavLink>
            ))}
          </nav>
        </ScrollableTabs>
      </header>
      <Suspense
        fallback={
          <Skeleton className="h-40 w-full" aria-label="Loading page" />
        }
      >
        <Outlet context={user} />
      </Suspense>
    </div>
  );
}
