import type { Context, Next } from "hono";
import { getCookie } from "hono/cookie";
import { verify } from "hono/jwt";
import { env } from "@/config/env";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { AuthUser, JwtPayload } from "@/common/types";
import { sendError } from "@/common/utils/response.util";

declare module "hono" {
  interface ContextVariableMap {
    user: AuthUser;
    sessionVersion: number;
  }
}

async function authenticate(
  c: Context,
  next: Next,
  { requirePasswordChanged }: {
    requirePasswordChanged: boolean;
  },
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
  if (requirePasswordChanged && session.user.mustChangePassword) {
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
  authenticate(c, next, { requirePasswordChanged: true });
export const passwordSetupAuth = (c: Context, next: Next) =>
  authenticate(c, next, { requirePasswordChanged: false });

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

  const userRecord = await db.query.users.findFirst({
    where: eq(users.id, payload.userId),
    columns: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      departmentId: true,
      isActive: true,
      mustChangePassword: true,
      sessionVersion: true,
    },
    with: {
      department: { columns: { name: true } },
      userRoles: {
        columns: {},
        with: { role: { columns: { name: true } } },
      },
    },
  });

  // Pre-migration tokens are valid only until this account's first password rotation.
  if (
    !userRecord?.isActive ||
    (payload.sessionVersion ?? 0) !== userRecord.sessionVersion
  )
    return null;

  const authUser: AuthUser = {
    id: userRecord.id,
    email: userRecord.email,
    firstName: userRecord.firstName,
    lastName: userRecord.lastName,
    departmentId: userRecord.departmentId,
    departmentName: userRecord.department?.name || null,
    isActive: userRecord.isActive,
    mustChangePassword: userRecord.mustChangePassword,
    roles: userRecord.userRoles.map(({ role }) => role.name),
  };

  return {
    user: authUser,
    expiresAt: payload.exp * 1000,
    version: userRecord.sessionVersion,
  };
}
