import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { createContext, Suspense, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/features/auth/session";

const AdministrationActionsTarget = createContext<HTMLDivElement | null>(null);

export function AdministrationActions({ title, children, compact = false }: { title: string; children: ReactNode; compact?: boolean }) {
  const target = useContext(AdministrationActionsTarget);
  return <><h1 className="sr-only">{title}</h1>{target && createPortal(compact ? <div data-compact-workflow-actions className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">{children}</div> : children, target)}</>;
}

export function AdministrationLayout({ user, tabs }: {
  user: User;
  tabs: ReadonlyArray<{ path: string; label: string; icon: LucideIcon }>;
}) {
  const [actionsTarget, setActionsTarget] = useState<HTMLDivElement | null>(null);

  return <div data-slot="administration-layout" className="grid min-w-0 gap-4">
    <header className="administration-toolbar flex min-w-0 flex-wrap items-end gap-x-4 gap-y-2 border-b">
      <ScrollableTabs>
        <nav aria-label="Administration sections" data-compact-workflow-tabs className="workflow-tab-bar">
          {tabs.map(({ path, label, icon: Icon }) => <NavLink key={path} to={`/admin/${path}`} className="workflow-tab">
            <Icon className="size-4" aria-hidden />
            {label}
          </NavLink>)}
        </nav>
      </ScrollableTabs>
      <div ref={setActionsTarget} className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-2 pb-1 empty:hidden" />
    </header>
    <AdministrationActionsTarget.Provider value={actionsTarget}>
      <Suspense fallback={<Skeleton className="h-40 w-full" aria-label="Loading page" />}>
        <Outlet context={user} />
      </Suspense>
    </AdministrationActionsTarget.Provider>
  </div>;
}
