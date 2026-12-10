import { Suspense, useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/services/session";

export function AdministrationLayout({ user, tabs }: {
  user: User;
  tabs: ReadonlyArray<{ path: string; label: string }>;
}) {
  const { pathname } = useLocation();
  const navigation = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navigation.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const active = nav.querySelector('[aria-current="page"]');
    if (!active) return;
    const { left, right } = active.getBoundingClientRect();
    const bounds = nav.getBoundingClientRect();
    if (left < bounds.left) nav.scrollLeft += left - bounds.left;
    if (right > bounds.right) nav.scrollLeft += right - bounds.right;
  }, [pathname]);

  return <div data-slot="administration-layout" className="grid min-w-0 gap-4">
    <header className="grid min-w-0 gap-2">
      <h1 className="font-heading text-2xl leading-[30px] font-semibold">Administration</h1>
      <nav ref={navigation} aria-label="Administration sections" className="flex min-w-0 gap-1 overflow-x-auto border-b p-1">
        {tabs.map(({ path, label }) => <Button key={path} asChild variant="ghost" size="sm" className="shrink-0 aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground">
          <NavLink to={`/admin/${path}`}>{label}</NavLink>
        </Button>)}
      </nav>
    </header>
    <Suspense fallback={<Skeleton className="h-40 w-full" aria-label="Loading page" />}>
      <Outlet context={user} />
    </Suspense>
  </div>;
}
