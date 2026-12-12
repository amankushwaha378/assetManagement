import type { Context, Next } from "hono";
import { getCookie } from "hono/cookie";
import { verify } from "hono/jwt";
import { env } from "@/config/env";
import { db } from "@/db";
import {
  users,
  userRoles,
  roles,
  rolePermissions,
  permissions,
} from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import type { AuthUser, DataScope, JwtPayload } from "@/common/types";
import { sendError } from "@/common/utils/response.util";

declare module "hono" {
  interface ContextVariableMap {
    user: AuthUser;
    sessionVersion: number;
    dataScope: DataScope;
  }
}

async function authenticate(
  c: Context,
  next: Next,
  allowPasswordChange: boolean,
) {
  // 1. Check HTTP-Only cookie first, then Bearer header
  let token = getCookie(c, "auth_token");

  if (!token) {
    const authHeader = c.req.header("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    }
  }

  if (!token) {
    return sendError(c, "Authentication required. Please log in.", 401);
  }

  let session: Awaited<ReturnType<typeof resolveSession>>;
  try {
    session = await resolveSession(token);
  } catch {
    return sendError(c, "Invalid or expired authentication token", 401);
  }
  if (!session)
    return sendError(c, "Invalid, expired, or deactivated session", 401);
  if (session.user.mustChangePassword && !allowPasswordChange) {
    return sendError(
      c,
      { code: "PASSWORD_CHANGE_REQUIRED" },
      403,
      "Change your temporary password to continue",
    );
  }
  c.set("user", session.user);
  c.set("sessionVersion", session.version);
  await next();
}

export const authMiddleware = (c: Context, next: Next) =>
  authenticate(c, next, false);
export const passwordSetupAuth = (c: Context, next: Next) =>
  authenticate(c, next, true);

export async function resolveSession(token: string) {
  const payload = (await verify(
    token,
    env.JWT_SECRET,
    "HS256",
  )) as unknown as JwtPayload;

  if (
    !Number.isSafeInteger(payload?.userId) ||
    payload.userId <= 0 ||
    typeof payload.exp !== "number" ||
    !Number.isFinite(payload.exp)
  )
    return null;

  // 2. Fetch user from DB
  const userRecord = await db.query.users.findFirst({
    where: eq(users.id, payload.userId),
    with: {
      department: true,
    },
  });

  // Pre-migration tokens are valid only until this account's first password rotation.
  if (
    !userRecord?.isActive ||
    (payload.sessionVersion ?? 0) !== userRecord.sessionVersion
  )
    return null;

  // 3. Fetch user roles
  const userRoleRecords = await db
    .select({
      roleId: userRoles.roleId,
      roleName: roles.name,
    })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, userRecord.id));

  const roleNames = userRoleRecords.map((r) => r.roleName);
  const roleIds = userRoleRecords.map((r) => r.roleId);

  // 4. Fetch permissions with data scope
  let userPermissionsList: { name: string; dataScope: DataScope }[] = [];

  if (roleIds.length > 0) {
    const perms = await db
      .select({
        permissionName: permissions.name,
        dataScope: rolePermissions.dataScope,
      })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(inArray(rolePermissions.roleId, roleIds));

    userPermissionsList = perms.map((p) => ({
      name: p.permissionName,
      dataScope: p.dataScope as DataScope,
    }));
  }

  const authUser: AuthUser = {
    id: userRecord.id,
    email: userRecord.email,
    firstName: userRecord.firstName,
    lastName: userRecord.lastName,
    departmentId: userRecord.departmentId,
    departmentName: userRecord.department?.name || null,
    isActive: userRecord.isActive,
    mustChangePassword: userRecord.mustChangePassword,
    roles: roleNames,
    permissions: userPermissionsList,
  };

  return {
    user: authUser,
    expiresAt: payload.exp * 1000,
    version: userRecord.sessionVersion,
  };
}
