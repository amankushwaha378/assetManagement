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

const dashboard = { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard };
const inventory = { to: "/inventory", label: "Inventory", icon: Boxes };
const assignments = { to: "/assignments", label: "Assignments", icon: PackageCheck };
const returns = { to: "/returns", label: "Returns & Inspections", icon: RotateCcw };
const maintenance = { to: "/maintenance", label: "Maintenance", icon: Wrench };
const transfers = { to: "/transfers", label: "Transfers", icon: ArrowLeftRight };
const licenses = { to: "/licenses", label: "Software Licenses", icon: KeyRound };
const requests = { to: "/requests", label: "Requests", icon: ClipboardList };
const reports = { to: "/reports", label: "Reports", icon: ChartNoAxesCombined };
const auditLogs = { to: "/audit", label: "Audit Logs", icon: FileClock };
const administration = { to: "/admin", label: "Administration", icon: Settings };
const users = { to: "/admin/users", label: "Users", icon: UsersRound };

const selfService: NavigationGroup = {
  title: "Self-Service",
  links: [
    { to: "/my/assets", label: "My Assets", icon: Boxes },
    { to: "/my/requests", label: "My Requests", icon: ClipboardList },
  ],
};

const maintenanceGroup: NavigationGroup = {
  title: "Asset Operations",
  links: [maintenance],
};

function getAdminNavigation(): NavigationGroup[] {
  return [
    { title: null, links: [dashboard] },
    {
      title: "Asset Operations",
      links: [inventory, assignments, returns, maintenance, transfers, licenses],
    },
    { title: "Requests & Approvals", links: [requests] },
    selfService,
    { title: "Governance", links: [reports, auditLogs, administration] },
  ];
}

function getAssetManagerNavigation(): NavigationGroup[] {
  return [
    { title: null, links: [dashboard] },
    {
      title: "Asset Operations",
      links: [inventory, assignments, returns, maintenance, transfers, licenses],
    },
    { title: "Requests & Approvals", links: [requests] },
    selfService,
    { title: "Governance", links: [reports, auditLogs, administration] },
  ];
}

function getManagerNavigation(): NavigationGroup[] {
  return [
    { title: "Requests & Approvals", links: [requests] },
    selfService,
    { title: "Governance", links: [users] },
  ];
}

function getEmployeeNavigation(): NavigationGroup[] {
  return [selfService];
}

function getTechnicianNavigation(): NavigationGroup[] {
  return [maintenanceGroup, selfService];
}

export function getWorkspaceNavigation(user: User): NavigationGroup[] {
  const { roles } = user;

  // Both operator sidebars already include Requests and Maintenance.
  // Operators access Users through Administration.
  if (roles.includes("ADMIN")) return getAdminNavigation();
  if (roles.includes("ASSET_MANAGER")) return getAssetManagerNavigation();

  const technician = roles.includes("TECHNICIAN");
  if (roles.includes("MANAGER")) {
    const managerNavigation = getManagerNavigation();
    return technician ? [maintenanceGroup, ...managerNavigation] : managerNavigation;
  }
  if (technician) return getTechnicianNavigation();

  // Self-Service is available to every signed-in user, even without a role.
  return getEmployeeNavigation();
}
