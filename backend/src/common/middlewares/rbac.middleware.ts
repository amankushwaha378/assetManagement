import type { Context, Next } from "hono";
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
        403,
      );
    }

    await next();
  };
}
