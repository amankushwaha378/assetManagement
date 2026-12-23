import { db } from "@/db";
import { departments, users } from "@/db/schema";
import { eq } from "drizzle-orm";

export function managedDepartmentMembers(managerId: number) {
  return db
    .select({ id: users.id })
    .from(users)
    .innerJoin(departments, eq(users.departmentId, departments.id))
    .where(eq(departments.managerId, managerId));
}
