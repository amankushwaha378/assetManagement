import { sign } from "hono/jwt";
import { db } from "@/db";
import { authAuditEvents, users, userRoles, roles } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { env } from "@/config/env";
import { AppError, type AuthUser } from "@/common/types";
import { hashPassword } from "@/common/utils/password.util";
import { socketService } from "@/common/services/socket.service";
import type { ChangePasswordInput, LoginInput } from "./auth.schema";
import {
  demoAccounts,
  demoAccountsEnabled,
  demoPassword,
} from "./demo-accounts";

export const sessionMaxAge = 7 * 24 * 60 * 60;

function issueToken(
  user: Pick<AuthUser, "id" | "email" | "roles">,
  sessionVersion: number,
) {
  return sign(
    {
      userId: user.id,
      email: user.email,
      roles: user.roles,
      sessionVersion,
      exp: Math.floor(Date.now() / 1000) + sessionMaxAge,
    },
    env.JWT_SECRET,
    "HS256",
  );
}

export class AuthService {
  async changePassword(
    sessionUser: AuthUser,
    sessionVersion: number,
    { currentPassword, newPassword }: ChangePasswordInput,
  ) {
    const userId = sessionUser.id;
    const currentSession = and(
      eq(users.id, userId),
      eq(users.isActive, true),
      eq(users.sessionVersion, sessionVersion),
    );
    const user = await db.query.users.findFirst({
      where: currentSession,
      columns: { passwordHash: true },
    });
    if (
      !user ||
      !(await Bun.password.verify(currentPassword, user.passwordHash))
    ) {
      throw new AppError("Current password is incorrect", 400);
    }

    if (currentPassword === newPassword)
      throw new AppError(
        "Choose a password different from your current password",
        400,
      );

    const passwordHash = await hashPassword(newPassword);
    const nextVersion = sessionVersion + 1;
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(users)
        .set({
          passwordHash,
          mustChangePassword: false,
          sessionVersion: nextVersion,
          updatedAt: new Date(),
        })
        .where(and(currentSession, eq(users.passwordHash, user.passwordHash)))
        .returning({ id: users.id });
      if (!updated)
        throw new AppError("Your session has changed. Sign in again", 401);
      await tx
        .insert(authAuditEvents)
        .values({ userId, actorId: userId, eventType: "PASSWORD_CHANGED" });
    });
    socketService.disconnectSessionVersion(userId, sessionVersion);
    return issueToken(sessionUser, nextVersion);
  }

  async listDemoAccounts() {
    const registered = await db.query.users.findMany({
      where: and(
        eq(users.isActive, true),
        inArray(
          users.email,
          demoAccounts.map(({ email }) => email),
        ),
      ),
      columns: { email: true, firstName: true, lastName: true },
      with: {
        userRoles: { columns: {}, with: { role: { columns: { name: true } } } },
      },
    });
    return demoAccounts.flatMap(({ email, role, label }) => {
      const user = registered.find((account) => account.email === email);
      if (user?.userRoles.length !== 1 || user.userRoles[0]?.role.name !== role)
        return [];
      return [
        {
          email,
          label,
          firstName: user.firstName,
          lastName: user.lastName,
          password: demoPassword,
        },
      ];
    });
  }

  async login(input: LoginInput) {
    const email = input.email.toLowerCase();
    if (
      !demoAccountsEnabled &&
      demoAccounts.some((account) => account.email === email)
    ) {
      throw new AppError("Invalid email or password", 401);
    }
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
      with: {
        department: true,
      },
    });

    if (!user) {
      throw new AppError("Invalid email or password", 401);
    }

    if (!user.isActive) {
      throw new AppError(
        "Your account has been deactivated. Please contact an administrator.",
        403,
      );
    }

    const isPasswordValid = await Bun.password.verify(
      input.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new AppError("Invalid email or password", 401);
    }

    // Fetch user roles
    const userRoleRecords = await db
      .select({ roleName: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.id));

    const roleNames = userRoleRecords.map((r) => r.roleName);

    const token = await issueToken(
      { ...user, roles: roleNames },
      user.sessionVersion,
    );

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        departmentId: user.departmentId,
        departmentName: user.department?.name || null,
        mustChangePassword: user.mustChangePassword,
        roles: roleNames,
      },
    };
  }
}

export const authService = new AuthService();
