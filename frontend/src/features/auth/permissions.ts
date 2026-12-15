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

export function canAccess(user: User, role: AccessRole) {
  return role === "admin"
    ? user.roles.includes("ADMIN")
    : role === "directory"
      ? canViewUserProfiles(user)
      : role === "approver"
        ? canApproveRequests(user)
        : role === "requests"
          ? isOperator(user) || canApproveRequests(user)
          : role === "maintenance"
            ? isOperator(user) || user.roles.includes("TECHNICIAN")
            : isOperator(user);
}
