import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  LogOut,
  Menu,
  Package,
  UserRound,
  X,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Link, matchPath, NavLink, useLocation } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { DashStatus } from "@/shared/stitch-status";
import { ConfirmSignOut, ErrorState } from "@/components/common/feedback";
import { NotificationLink } from "@/features/notifications/components/notification-link";
import { ThemeToggle } from "@/shared/theme";
import { api, errorMessage } from "@/lib/api";
import type { AssetDetail } from "@/services/assets";
import { shortDate } from "@/features/dashboard/api/dashboard";
import type { User } from "@/features/auth/session";
import { usePreferences } from "@/store/preferences";
import { cn } from "@/lib/utils";
import { displayLabels, navGroups, type NavigationItem } from "./navigation";
import { formatStatus } from "@/lib/record-format";
import "@/features/dashboard/dashboard.css";

type AssetDetailPerson = { id: number | null; name: string; label: string };
type Selection = { id: number; tag: string; person?: AssetDetailPerson };
const InspectAssetContext = createContext<
  (id: number, tag: string, person?: AssetDetailPerson) => void
>(() => {});
export const useInspectAsset = () => useContext(InspectAssetContext);
const roleLabels: Record<string, string> = {
  ADMIN: "Admin",
  ASSET_MANAGER: "Asset Manager",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
  TECHNICIAN: "Technician",
};
const desktopWidth = "(min-width: 64rem)";
const wideDesktopWidth = "(min-width: 80rem)";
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

function subscribeToWideDesktop(change: () => void) {
  const viewport = window.matchMedia(wideDesktopWidth);
  viewport.addEventListener("change", change);
  return () => viewport.removeEventListener("change", change);
}

function getWideDesktop() {
  return window.matchMedia(wideDesktopWidth).matches;
}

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

type SignOut = () => void | Promise<void>;

function AccountMenu({
  user,
  onSignOut,
  preview,
}: {
  user: User;
  onSignOut: SignOut;
  preview: boolean;
}) {
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const initials =
    `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();
  const name = `${user.firstName} ${user.lastName}`.trim();
  const roles = user.roles
    .map((role) => roleLabels[role] ?? formatStatus(role))
    .join(", ");

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={accountTrigger}
            type="button"
            variant="ghost"
            aria-label={`Account menu for ${name}`}
            className="gap-1.5 px-1"
          >
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-full border bg-[var(--dash-raised)] text-[11px] font-semibold text-primary"
            >
              {initials || <UserRound data-icon="inline-start" />}
            </span>
            <span className="hidden max-w-32 truncate text-xs xl:inline">
              {name}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="hidden size-3.5 text-muted-foreground xl:block"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-60 max-w-[calc(100vw-1.5rem)]"
          onCloseAutoFocus={(event) => {
            if (confirmingSignOut) event.preventDefault();
          }}
        >
          <DropdownMenuLabel className="grid gap-0.5 p-2">
            <span className="truncate text-sm font-semibold text-foreground">
              {name}
            </span>
            {user.email && (
              <span className="truncate font-normal" title={user.email}>
                {user.email}
              </span>
            )}
            {roles && (
              <span className="font-normal wrap-anywhere">{roles}</span>
            )}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {!preview && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                  <Link to="/me">
                    <UserRound aria-hidden="true" />
                    My Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/my/assets">
                    <Package aria-hidden="true" />
                    My Assets
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/my/requests">
                    <ClipboardList aria-hidden="true" />
                    My Requests
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setConfirmingSignOut(true)}
          >
            <LogOut aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmSignOut
        onConfirm={onSignOut}
        control={{
          open: confirmingSignOut,
          onOpenChange: setConfirmingSignOut,
        }}
        restoreFocus={() => accountTrigger.current?.focus()}
      />
    </>
  );
}

function DashboardSidebar({
  items,
  compact,
  counts,
  close,
  home,
}: {
  items: NavigationItem[];
  compact?: boolean;
  counts: Record<string, number | undefined>;
  close?: () => void;
  home: string;
}) {
  function navItem(item: NavigationItem) {
    const { to } = item;
    const Icon = item.icon;
    const label = displayLabels[to] ?? item.label;
    const count = counts[to] ?? 0;
    const overdue = to === "/assignments";
    const countLabel = count.toLocaleString();
    const attention =
      count > 0
        ? `${countLabel} ${overdue ? "overdue" : "awaiting action"}`
        : undefined;
    return (
      <li key={to}>
        <NavLink
          end={to !== "/inventory" && to !== "/admin" && to !== "/admin/users"}
          to={to}
          onClick={close}
          title={attention ? `${label} · ${attention}` : label}
          className={({ isActive }) =>
            cn(
              "dash-nav-link",
              compact && "justify-center px-0",
              isActive && "dash-nav-active",
            )
          }
        >
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          <span className={compact ? "sr-only" : "min-w-0 flex-1 truncate"}>
            {label}
          </span>
          {attention && <span className="sr-only">{attention}</span>}
          {!compact && attention && (
            <Badge
              variant={overdue ? "danger" : "warning"}
              aria-hidden="true"
              className="tabular-nums"
            >
              {countLabel}
            </Badge>
          )}
        </NavLink>
      </li>
    );
  }
  return (
    <>
      <Link
        to={home}
        onClick={close}
        className={cn(
          "flex h-12 shrink-0 items-center gap-2 border-b px-4",
          compact && "justify-center px-0",
        )}
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-sm bg-[var(--dash-brand)] text-[var(--dash-on-brand)]">
          <Box className="size-4" />
        </span>
        <span
          className={
            compact ? "sr-only" : "text-[15px] font-semibold tracking-tight"
          }
        >
          AssetFlow
        </span>
      </Link>
      <nav
        className="flex flex-1 flex-col gap-4 overflow-y-auto px-0 pt-5 pb-3"
        aria-label="Primary Navigation"
      >
        {navGroups.map((group) => {
          const links = group.links.flatMap(
            (to) => items.find((item) => item.to === to) ?? [],
          );
          if (!links.length) return null;
          return (
            <div
              key={group.title ?? "Dashboard"}
              className="border-t px-2 pt-3 first:border-t-0 first:pt-0"
            >
              {!compact && group.title && (
                <div className="dash-label mb-1.5 px-2">{group.title}</div>
              )}
              <ul
                aria-label={group.title ?? undefined}
                className="grid gap-0.5"
              >
                {links.map(navItem)}
              </ul>
            </div>
          );
        })}
      </nav>
    </>
  );
}

function AssetDrawer({
  selection,
  close,
  restoreFocus,
}: {
  selection: Selection | null;
  close: () => void;
  restoreFocus: () => void;
}) {
  const detail = useQuery({
    queryKey: ["assets", "detail", String(selection?.id ?? "")],
    queryFn: ({ signal }) =>
      api<AssetDetail>(`/assets/${selection?.id}`, { signal }),
    enabled: selection !== null,
  });
  const asset = detail.data?.data;
  const tag = asset?.assetTag ?? selection?.tag;
  return (
    <Sheet
      open={selection !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="max-w-[24rem]"
        closeLabel="Close asset record"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          {tag && (
            <span className="font-mono text-xs font-medium wrap-anywhere text-primary">
              {tag}
            </span>
          )}
          <SheetTitle>Asset Record</SheetTitle>
          <SheetDescription>
            {asset
              ? `${asset.model.manufacturer} ${asset.model.modelName}`
              : "Inventory record"}
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          {selection?.person && (
            <p className="dash-panel p-3 text-sm">
              <span className="text-muted-foreground">
                {selection.person.label}{" "}
              </span>
              <UserProfileLink
                userId={selection.person.id}
                label={selection.person.name}
                onNavigate={close}
              />
            </p>
          )}
          {detail.isPending ? (
            <Skeleton className="h-32" aria-label="Loading asset record" />
          ) : detail.isError ? (
            <ErrorState
              message={errorMessage(detail.error)}
              retry={() => void detail.refetch()}
            />
          ) : (
            asset && (
              <>
                <section className="grid gap-3 rounded-xl border bg-card p-4">
                  <h3 className="font-heading text-base font-semibold">
                    Inventory details
                  </h3>
                  <p className="wrap-anywhere text-sm text-muted-foreground">
                    {asset.model.category.name}
                    {asset.activeCustody && (
                      <>
                        {" "}
                        · Assigned to{" "}
                        <UserProfileLink
                          person={asset.activeCustody.assignedTo}
                          onNavigate={close}
                        />
                      </>
                    )}
                  </p>
                  <dl className="grid gap-x-4 gap-y-3 border-t pt-3 sm:grid-cols-2">
                    {[
                      [
                        "Status",
                        <DashStatus
                          label={asset.status}
                          tone={
                            asset.status === "AVAILABLE"
                              ? "positive"
                              : asset.status === "LOST"
                                ? "danger"
                                : asset.status === "UNDER_REPAIR"
                                  ? "warning"
                                  : "info"
                          }
                        />,
                      ],
                      [
                        "Condition",
                        <DashStatus
                          label={asset.condition}
                          tone={
                            asset.condition === "DAMAGED" ||
                            asset.condition === "NON_FUNCTIONAL"
                              ? "danger"
                              : "positive"
                          }
                        />,
                      ],
                      [
                        "Warranty Expiry",
                        asset.warrantyExpiry
                          ? shortDate(asset.warrantyExpiry)
                          : "—",
                      ],
                      ["Department", asset.department?.name ?? "—"],
                    ].map(([label, content], index) => (
                      <div key={index} className="grid min-w-0 gap-1">
                        <dt className="text-xs text-muted-foreground">
                          {label}
                        </dt>
                        <dd className="wrap-anywhere text-sm font-medium">
                          {content}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              </>
            )
          )}
        </SheetBody>
        {asset && (
          <SheetFooter>
            <Button asChild>
              <DetailLink to={`/inventory/${asset.id}`} onClick={close}>
                Inspect Record
              </DetailLink>
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

export interface StitchWorkspaceProps {
  user: User;
  items: NavigationItem[];
  onSignOut: SignOut;
}

export function StitchWorkspace({
  user,
  items,
  onSignOut,
  title,
  counts,
  children,
  preview = false,
  documentScroll = false,
  detailPage = false,
  fitTable = false,
}: StitchWorkspaceProps & {
  title: string;
  counts: Record<string, number | undefined>;
  children: ReactNode;
  preview?: boolean;
  documentScroll?: boolean;
  detailPage?: boolean;
  fitTable?: boolean;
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
  const home = "/";
  const desktopToggle = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const inspectTrigger = useRef<HTMLElement | null>(null);
  const inspect = useCallback(
    (id: number, tag: string, person?: AssetDetailPerson) => {
      inspectTrigger.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setSelection({ id, tag, person });
    },
    [],
  );
  function closeRecord() {
    setSelection(null);
  }
  function restoreRecordFocus() {
    const trigger = inspectTrigger.current;
    if (trigger?.isConnected) trigger.focus();
    else document.getElementById("stitch-main")?.focus();
  }
  const { sidebarCollapsed, toggleSidebar } = usePreferences();
  const wideDesktop = useSyncExternalStore(
    subscribeToWideDesktop,
    getWideDesktop,
  );
  const [laptopExpanded, setLaptopExpanded] = useState(false);
  const compact = wideDesktop ? sidebarCollapsed : !laptopExpanded;
  useEffect(() => {
    setMobileOpen(false);
  }, [routeKey]);
  useLayoutEffect(() => {
    const workspace = main.current;
    if (!workspace) return;
    workspace.scrollTo({ top: 0, behavior: "instant" });
    if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches)
      return;
    const animation = workspace.animate([{ opacity: 0.85 }, { opacity: 1 }], {
      duration: 170,
      easing: "ease-out",
    });
    return () => animation.cancel();
  }, [pathname]);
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
    <div
      data-scroll-mode={documentScroll ? "page" : undefined}
      className={cn(
        "dash-workspace flex",
        documentScroll ? "min-h-dvh" : "h-dvh overflow-hidden",
      )}
    >
      <a
        href="#stitch-main"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-background focus:p-2"
      >
        Skip to content
      </a>
      <aside
        id="desktop-navigation"
        className={cn(
          "hidden min-h-0 shrink-0 flex-col overflow-x-clip border-r bg-sidebar lg:flex motion-safe:transition-[width] motion-safe:duration-[230ms] motion-safe:ease-(--motion-ease-out)",
          documentScroll && "sticky top-0 h-dvh",
          compact ? "w-16" : "w-56",
        )}
      >
        <DashboardSidebar
          items={items}
          compact={compact}
          counts={counts}
          home={home}
        />
      </aside>
      <div
        className={cn(
          "min-w-0 flex-1",
          !documentScroll && "flex min-h-0 flex-col",
        )}
      >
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
                <DashboardSidebar
                  items={items}
                  counts={counts}
                  close={() => setMobileOpen(false)}
                  home={home}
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
              onClick={
                wideDesktop
                  ? toggleSidebar
                  : () => setLaptopExpanded((expanded) => !expanded)
              }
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
        <main
          ref={main}
          id="stitch-main"
          tabIndex={-1}
          data-fit-table={fitTable && !documentScroll ? "" : undefined}
          className={cn(
            "min-w-0 p-3 outline-none",
            documentScroll && !detailPage ? "sm:p-6" : "sm:p-4 xl:p-5",
            !documentScroll &&
              "dash-main relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain",
          )}
        >
          <InspectAssetContext.Provider value={inspect}>
            {children}
          </InspectAssetContext.Provider>
        </main>
      </div>
      <AssetDrawer
        selection={selection}
        close={closeRecord}
        restoreFocus={restoreRecordFocus}
      />
    </div>
  );
}
