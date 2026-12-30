import {
  ArrowLeftRight,
  Boxes,
  ChartNoAxesCombined,
  ClipboardList,
  FileClock,
  KeyRound,
  LayoutDashboard,
  PackageCheck,
  RotateCcw,
  Settings,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { matchPath } from "react-router-dom";
import { administrationTabs } from "@/app/administration-tabs";
import { canAccess, isOperator } from "@/shared/auth/lib/permissions";
import type { AccessRole } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";

export interface NavigationItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

export interface NavigationGroup {
  title: string | null;
  links: NavigationItem[];
}

interface NavigationLink extends NavigationItem {
  role?: AccessRole;
  hideForOperators?: boolean;
  titleWhenRestricted?: boolean;
  pageTitle?: string;
}

const navigationGroups: { title: string | null; links: NavigationLink[] }[] = [
  {
    title: null,
    links: [
      {
        to: "/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        role: "operator",
        titleWhenRestricted: true,
      },
    ],
  },
  {
    title: "Asset Operations",
    links: [
      { to: "/inventory", label: "Inventory", icon: Boxes, role: "operator" },
      {
        to: "/assignments",
        label: "Assignments",
        icon: PackageCheck,
        role: "operator",
      },
      {
        to: "/returns",
        label: "Returns & Inspections",
        icon: RotateCcw,
        role: "operator",
        titleWhenRestricted: true,
      },
      {
        to: "/maintenance",
        label: "Maintenance",
        icon: Wrench,
        role: "maintenance",
      },
      {
        to: "/transfers",
        label: "Transfers",
        icon: ArrowLeftRight,
        role: "operator",
      },
      {
        to: "/licenses",
        label: "Software Licenses",
        pageTitle: "Software licenses",
        icon: KeyRound,
        role: "operator",
      },
    ],
  },
  {
    title: "Requests & Approvals",
    links: [
      {
        to: "/requests",
        label: "Requests",
        icon: ClipboardList,
        role: "requests",
      },
    ],
  },
  {
    title: "Self-Service",
    links: [
      { to: "/my/assets", label: "My Assets", icon: Boxes },
      { to: "/my/requests", label: "My Requests", icon: ClipboardList },
    ],
  },
  {
    title: "Governance",
    links: [
      {
        to: "/reports",
        label: "Reports",
        icon: ChartNoAxesCombined,
        role: "operator",
        titleWhenRestricted: true,
      },
      {
        to: "/audit",
        label: "Audit Logs",
        icon: FileClock,
        role: "operator",
        titleWhenRestricted: true,
      },
      {
        to: "/admin",
        label: "Administration",
        icon: Settings,
        role: "operator",
      },
      {
        to: "/admin/users",
        label: "Users",
        icon: UsersRound,
        role: "directory",
        hideForOperators: true,
      },
    ],
  },
];
const navigationLinks = navigationGroups.flatMap(({ links }) => links);

const standalonePages = [
  { path: "/inventory/:id", title: "Asset Details", detail: true },
  {
    path: "/admin/users/:id",
    title: "User Details",
    detail: true,
    fitTable: true,
  },
  { path: "/me", title: "My Profile" },
  { path: "/notifications", title: "Notifications", fitTable: true },
];

export function getWorkspaceNavigation(user: User, pathname: string) {
  const operator = isOperator(user);
  const matches = (path: string) => Boolean(matchPath(path, pathname));
  const isVisible = ({ role, hideForOperators }: NavigationLink) =>
    (!role || canAccess(user, role)) && !(hideForOperators && operator);

  const groups: NavigationGroup[] = navigationGroups
    .map(({ title, links }) => ({ title, links: links.filter(isVisible) }))
    .filter(({ links }) => links.length > 0);

  const standalonePage = standalonePages.find(({ path }) => matches(path));
  const administrationTab = administrationTabs.find(({ path }) =>
    matches(`/admin/${path}`),
  );
  const currentLink = navigationLinks.find(({ to }) => matches(to));
  const linkTitle =
    currentLink && (currentLink.titleWhenRestricted || isVisible(currentLink))
      ? (currentLink.pageTitle ?? currentLink.label)
      : undefined;
  let title = linkTitle ?? "Asset management";
  if (standalonePage) title = standalonePage.title;
  else if (matches("/admin/*")) title = administrationTab?.label ?? "Administration";

  return {
    operator,
    groups,
    title,
    documentScroll: matches("/dashboard") || matches("/reports"),
    detailPage: standalonePage?.detail ?? false,
    fitTable:
      Boolean(standalonePage?.fitTable || administrationTab) ||
      navigationLinks.some(({ to }) => !to.startsWith("/admin") && matches(to)),
  };
}
