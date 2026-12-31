import { matchPath } from "react-router-dom";
import { administrationTabs } from "@/app/administration-tabs";
import type { User } from "@/shared/auth/lib/auth.types";
import { canAccess, isOperator } from "@/shared/auth/lib/permissions";

function getAdministrationTab(pathname: string) {
  return administrationTabs.find(({ path }) => matchPath(`/admin/${path}`, pathname));
}

export function getWorkspaceLayout(pathname: string) {
  const matches = (path: string) => Boolean(matchPath(path, pathname));
  const documentScroll = matches("/dashboard") || matches("/reports");
  const userDetails = matches("/admin/users/:id");
  const detailPage = matches("/inventory/:id") || userDetails;
  const fitTable =
    documentScroll ||
    userDetails ||
    matches("/notifications") ||
    matches("/inventory") ||
    matches("/assignments") ||
    matches("/returns") ||
    matches("/maintenance") ||
    matches("/transfers") ||
    matches("/licenses") ||
    matches("/requests") ||
    matches("/my/assets") ||
    matches("/my/requests") ||
    matches("/audit") ||
    Boolean(getAdministrationTab(pathname));

  return { documentScroll, detailPage, fitTable };
}

export function getWorkspacePageTitle(user: User, pathname: string) {
  const matches = (path: string) => Boolean(matchPath(path, pathname));

  if (matches("/inventory/:id")) return "Asset Details";
  if (matches("/admin/users/:id")) return "User Details";
  if (matches("/me")) return "My Profile";
  if (matches("/notifications")) return "Notifications";
  if (matches("/admin/*")) {
    return getAdministrationTab(pathname)?.label ?? "Administration";
  }

  if (matches("/dashboard")) return "Dashboard";
  if (matches("/returns")) return "Returns & Inspections";
  if (matches("/reports")) return "Reports";
  if (matches("/audit")) return "Audit Logs";
  if (matches("/my/assets")) return "My Assets";
  if (matches("/my/requests")) return "My Requests";

  if (isOperator(user)) {
    if (matches("/inventory")) return "Inventory";
    if (matches("/assignments")) return "Assignments";
    if (matches("/transfers")) return "Transfers";
    if (matches("/licenses")) return "Software licenses";
  }
  if (matches("/maintenance") && canAccess(user, "maintenance")) return "Maintenance";
  if (matches("/requests") && canAccess(user, "requests")) return "Requests";

  return "Asset management";
}
