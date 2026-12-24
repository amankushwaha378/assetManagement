import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Menu, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Link, matchPath, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { User } from "@/features/auth/session";
import { NotificationLink } from "@/features/notifications/components/notification-link";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/shared/theme";
import { navGroups, type NavigationItem } from "../navigation";
import { AccountMenu, type SignOut } from "./account-menu";
import { WorkspaceSidebar } from "./workspace-sidebar";

const desktopWidth = "(min-width: 64rem)";
const indiaTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
});
const indiaDateTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "medium",
});

function WorkspaceSyncStatus() {
  const cache = useQueryClient().getQueryCache();
  const subscribe = useCallback(
    (notify: () => void) => cache.subscribe(notify),
    [cache],
  );
  const readLatestSync = useCallback(
    () =>
      cache
        .getAll()
        .reduce(
          (latest, { state }) =>
            state.data == null ? latest : Math.max(latest, state.dataUpdatedAt),
          0,
        ),
    [cache],
  );
  const syncedAt = useSyncExternalStore(subscribe, readLatestSync);
  const date = syncedAt > 0 ? new Date(syncedAt) : undefined;

  return (
    <span
      className="dash-mono inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap"
      title={
        date
          ? `Latest successful data load: ${indiaDateTime.format(date)} IST`
          : undefined
      }
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          date ? "bg-[var(--dash-available)]" : "bg-muted-foreground",
        )}
      />
      <span className="sr-only sm:not-sr-only">
        {date ? (
          <time dateTime={date.toISOString()}>
            Synced {indiaTime.format(date)} IST
          </time>
        ) : (
          "Sync pending"
        )}
      </span>
    </span>
  );
}

export function WorkspaceHeader({
  user,
  items,
  counts,
  title,
  preview,
  detailPage,
  compact,
  onSignOut,
  onToggleSidebar,
}: {
  user: User;
  items: NavigationItem[];
  counts: Record<string, number | undefined>;
  title: string;
  preview: boolean;
  detailPage: boolean;
  compact: boolean;
  onSignOut: SignOut;
  onToggleSidebar: () => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { key: routeKey, pathname } = useLocation();
  const section = matchPath("/admin/*", pathname)
    ? "Administration"
    : navGroups.find(({ links }) =>
        links.some(
          (path) =>
            items.some(({ to }) => to === path) &&
            matchPath({ path, end: false }, pathname),
        ),
      )?.title;
  const dashboardAvailable = items.some(({ to }) => to === "/dashboard");
  const breadcrumbHome =
    !preview && !matchPath("/dashboard", pathname)
      ? dashboardAvailable
        ? { label: "Dashboard", to: "/dashboard" }
        : { label: "Home", to: "/" }
      : undefined;
  const desktopToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [routeKey]);
  useEffect(() => {
    if (!mobileOpen) return;
    const viewport = window.matchMedia(desktopWidth);
    function closeOnDesktop() {
      if (viewport.matches) setMobileOpen(false);
    }
    closeOnDesktop();
    viewport.addEventListener("change", closeOnDesktop);
    return () => viewport.removeEventListener("change", closeOnDesktop);
  }, [mobileOpen]);

  return (
    <header className="dash-toolbar shrink-0">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="pointer-coarse:size-11 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="workspace-navigation-sheet gap-0 bg-sidebar data-[side=left]:w-56"
            showCloseButton={false}
            onCloseAutoFocus={(event) => {
              if (!window.matchMedia(desktopWidth).matches) return;
              event.preventDefault();
              desktopToggle.current?.focus();
            }}
          >
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SheetDescription className="sr-only">
              Browse AssetFlow pages.
            </SheetDescription>
            <WorkspaceSidebar
              items={items}
              counts={counts}
              close={() => setMobileOpen(false)}
            />
            <SheetClose asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                className="absolute top-0.5 right-1 pointer-coarse:size-11"
                aria-label="Close navigation"
              >
                <X />
              </Button>
            </SheetClose>
          </SheetContent>
        </Sheet>
        <Button
          ref={desktopToggle}
          variant="ghost"
          size="icon-sm"
          className="hidden shrink-0 pointer-coarse:size-11 lg:inline-flex"
          aria-controls="desktop-navigation"
          aria-expanded={!compact}
          aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          onClick={onToggleSidebar}
        >
          <Menu />
        </Button>
        <nav aria-label="Breadcrumb" className="min-w-0 text-sm leading-5">
          <ol className="flex flex-wrap items-center gap-x-1.5 sm:gap-x-2">
            {breadcrumbHome && (
              <li className="hidden sm:list-item">
                <Link
                  to={breadcrumbHome.to}
                  className="inline-flex min-h-6 items-center rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {breadcrumbHome.label}
                </Link>
              </li>
            )}
            {section && (
              <li
                className={cn(
                  "min-w-0 items-center gap-1.5 text-muted-foreground sm:gap-2",
                  detailPage ? "hidden lg:flex" : "hidden sm:flex",
                )}
              >
                {breadcrumbHome && (
                  <ChevronRight
                    className="size-3 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{section}</span>
              </li>
            )}
            <li className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              {(section || breadcrumbHome) && (
                <ChevronRight
                  className="hidden size-3 shrink-0 text-muted-foreground sm:block"
                  aria-hidden="true"
                />
              )}
              <span
                className="min-w-0 font-semibold wrap-anywhere"
                aria-current="page"
              >
                {title}
              </span>
            </li>
          </ol>
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-2.5 pointer-coarse:[&>:is(button,a)]:min-h-11 pointer-coarse:[&>:is(button,a)]:min-w-11">
        {!preview && (
          <>
            <WorkspaceSyncStatus />
            <NotificationLink />
          </>
        )}
        <ThemeToggle />
        <AccountMenu user={user} onSignOut={onSignOut} preview={preview} />
      </div>
    </header>
  );
}
