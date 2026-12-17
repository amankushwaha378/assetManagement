import type { User } from "./session";

export function isOperator(user: User) {
  return user.roles.some(
    (role) => role === "ADMIN" || role === "ASSET_MANAGER",
  );
}

export function canViewUserProfiles(user: User) {
  return isOperator(user) || user.roles.includes("MANAGER");
}

export function canApproveRequests(user: User) {
  return user.roles.some((role) => role === "ADMIN" || role === "MANAGER");
}

export type AccessRole =
  | "operator"
  | "admin"
  | "approver"
  | "requests"
  | "maintenance"
  | "directory";

export function canAccess(user: User, role: AccessRole): boolean {
  switch (role) {
    case "admin":
      return user.roles.includes("ADMIN");
    case "directory":
      return canViewUserProfiles(user);
    case "approver":
      return canApproveRequests(user);
    case "requests":
      return isOperator(user) || canApproveRequests(user);
    case "maintenance":
      return isOperator(user) || user.roles.includes("TECHNICIAN");
    default:
      return isOperator(user);
  }
}
