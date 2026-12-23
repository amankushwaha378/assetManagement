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
import {
  canAccess,
  canApproveRequests,
  isOperator,
} from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";

export interface NavigationItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

export const navGroups = [
  { title: null, links: ["/dashboard"] },
  {
    title: "Asset Operations",
    links: [
      "/inventory",
      "/assignments",
      "/returns",
      "/maintenance",
      "/transfers",
      "/licenses",
    ],
  },
  { title: "Requests & Approvals", links: ["/requests"] },
  { title: "Self-Service", links: ["/my/assets", "/my/requests"] },
  {
    title: "Governance",
    links: ["/reports", "/audit", "/admin", "/admin/users"],
  },
];
export const displayLabels: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/returns": "Returns & Inspections",
  "/my/assets": "My Assets",
  "/my/requests": "My Requests",
  "/licenses": "Software Licenses",
  "/audit": "Audit Logs",
};

const operations: NavigationItem[] = [
  { label: "Lifecycle Overview", to: "/dashboard", icon: LayoutDashboard },
  { label: "Inventory", to: "/inventory", icon: Boxes },
  { label: "Assignments", to: "/assignments", icon: PackageCheck },
  { label: "Returns", to: "/returns", icon: RotateCcw },
  { label: "Maintenance", to: "/maintenance", icon: Wrench },
  { label: "Transfers", to: "/transfers", icon: ArrowLeftRight },
  { label: "Software licenses", to: "/licenses", icon: KeyRound },
  { label: "Reports", to: "/reports", icon: ChartNoAxesCombined },
  { label: "Audit logs", to: "/audit", icon: FileClock },
];
const personalNavigation: NavigationItem[] = [
  { label: "My assets", to: "/my/assets", icon: Boxes },
  { label: "My requests", to: "/my/requests", icon: ClipboardList },
];

export function getWorkspaceNavigation(
  user: User,
  pathname: string,
  administrationRoutes: readonly { path: string; label: string }[],
) {
  const operator = isOperator(user);
  const canApprove = canApproveRequests(user);

  const items: NavigationItem[] = [...(operator ? operations : [])];
  if (operator || canApprove)
    items.push({ label: "Requests", to: "/requests", icon: ClipboardList });
  if (operator)
    items.push({ label: "Administration", to: "/admin", icon: Settings });
  else if (canAccess(user, "directory"))
    items.push({ label: "Users", to: "/admin/users", icon: UsersRound });
  if (!operator && user.roles.includes("TECHNICIAN"))
    items.push({ label: "Maintenance", to: "/maintenance", icon: Wrench });
  items.push(...personalNavigation);

  const dashboard = Boolean(matchPath("/dashboard", pathname));
  const assetDetails = Boolean(matchPath("/inventory/:id", pathname));
  const userDetails = Boolean(matchPath("/admin/users/:id", pathname));
  const returns = Boolean(matchPath("/returns", pathname));
  const personalRequests = Boolean(matchPath("/my/requests", pathname));
  const personalAssets = Boolean(matchPath("/my/assets", pathname));
  const personalProfile = Boolean(matchPath("/me", pathname));
  const reports = Boolean(matchPath("/reports", pathname));
  const auditLogs = Boolean(matchPath("/audit", pathname));
  const administration = Boolean(matchPath("/admin/*", pathname));
  const title = dashboard
    ? "Dashboard"
    : reports
      ? "Reports"
      : auditLogs
        ? "Audit Logs"
        : personalAssets
          ? "My Assets"
          : personalRequests
            ? "My Requests"
            : returns
              ? "Returns & Inspections"
              : assetDetails
                ? "Asset Details"
                : personalProfile
                  ? "My Profile"
                  : matchPath("/notifications", pathname)
                    ? "Notifications"
                    : userDetails
                      ? "User Details"
                      : administration
                        ? (administrationRoutes.find(({ path }) =>
                            matchPath(`/admin/${path}`, pathname),
                          )?.label ?? "Administration")
                        : (items.find((item) => matchPath(item.to, pathname))
                            ?.label ?? "Asset management");
  const tablePagePaths = [
    ...operations.map(({ to }) => to),
    ...personalNavigation.map(({ to }) => to),
    ...administrationRoutes.map(({ path }) => `/admin/${path}`),
    "/requests",
    "/notifications",
  ];

  return {
    operator,
    items,
    title,
    documentScroll: reports || dashboard,
    detailPage: userDetails || assetDetails,
    fitTable:
      userDetails || tablePagePaths.some((path) => matchPath(path, pathname)),
  };
}
