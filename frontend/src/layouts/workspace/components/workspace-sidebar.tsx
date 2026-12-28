import { Box } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { NavigationGroup, NavigationItem } from "../lib/workspace-navigation";

export function WorkspaceSidebar({
  groups,
  compact,
  counts,
  close,
}: {
  groups: NavigationGroup[];
  compact?: boolean;
  counts: Record<string, number | undefined>;
  close?: () => void;
}) {
  function navItem(item: NavigationItem) {
    const { to, label } = item;
    const Icon = item.icon;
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
        to="/"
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
        {groups.map(({ title, links }) => (
          <div
            key={title ?? "Dashboard"}
            className="border-t px-2 pt-3 first:border-t-0 first:pt-0"
          >
            {!compact && title && (
              <div className="dash-label mb-1.5 px-2">{title}</div>
            )}
            <ul aria-label={title ?? undefined} className="grid gap-0.5">
              {links.map(navItem)}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}
