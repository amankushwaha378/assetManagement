import { db } from "@/db";
import { users, roles, userRoles } from "@/db/schema";
import { inArray, and, eq } from "drizzle-orm";

export async function getUsersByRoles(
  roleNames: string[],
  database: Pick<typeof db, "select"> = db,
) {
  const matchingRoles = await database
    .select({ id: roles.id })
    .from(roles)
    .where(inArray(roles.name, roleNames));

  if (matchingRoles.length === 0) return [];

  const roleIds = matchingRoles.map((r) => r.id);

  const userRoleRows = await database
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .where(inArray(userRoles.roleId, roleIds));

  const userIds = [...new Set(userRoleRows.map((ur) => ur.userId))];
  if (userIds.length === 0) return [];

  return database
    .select({
      id: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
    })
    .from(users)
    .where(and(inArray(users.id, userIds), eq(users.isActive, true)));
}
