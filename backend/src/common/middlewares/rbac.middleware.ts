import type { Context, Next } from "hono";
import type { AuthUser, DataScope } from "@/common/types";
import { sendError } from "@/common/utils/response.util";

/**
 * Require at least one of the specified roles.
 * Admins automatically bypass role checks.
 */
export function requireRole(...allowedRoles: string[]) {
  return async (c: Context, next: Next) => {
    const user = c.get("user");

    if (!user) {
      return sendError(c, "Unauthorized", 401);
    }

    if (user.roles.includes("ADMIN")) {
      await next();
      return;
    }

    const hasRole = allowedRoles.some((role) => user.roles.includes(role));
    if (!hasRole) {
      return sendError(
        c,
        `Access denied. Requires one of: ${allowedRoles.join(", ")}`,
        403
      );
    }

    await next();
  };
}

const scopePriority: Record<DataScope, number> = { ALL: 4, TEAM: 3, ASSIGNED: 2, OWN: 1 };

export function getPermissionScope(
  user: AuthUser,
  permissionName: string,
  { allowWildcard = true }: { allowWildcard?: boolean } = {},
): DataScope | undefined {
  if (user.roles.includes("ADMIN")) return "ALL";

  let highest: DataScope | undefined;
  for (const permission of user.permissions) {
    if (permission.name !== permissionName && !(allowWildcard && permission.name === "*")) continue;
    if (!highest || scopePriority[permission.dataScope] > scopePriority[highest]) {
      highest = permission.dataScope;
    }
  }
  return highest;
}

/** Require a specific permission and resolve its highest data scope. */
export function requirePermission(permissionName: string) {
  return async (c: Context, next: Next) => {
    const user = c.get("user");
    if (!user) return sendError(c, "Unauthorized", 401);

    const scope = getPermissionScope(user, permissionName);
    if (!scope) {
      return sendError(
        c,
        `Forbidden: Missing required permission [${permissionName}]`,
        403
      );
    }

    c.set("dataScope", scope);
    await next();
  };
}
