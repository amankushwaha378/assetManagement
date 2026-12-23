import { and, asc, eq, inArray } from "drizzle-orm";
import type { db } from "@/db";
import { assets, maintenanceTasks } from "@/db/schema";

type AssetCondition = typeof assets.$inferSelect.condition;
export const activeMaintenanceStatuses: (typeof maintenanceTasks.$inferSelect.status)[] =
  ["PENDING", "IN_PROGRESS"];

export function requiresRepair(condition: AssetCondition) {
  return condition === "DAMAGED" || condition === "NON_FUNCTIONAL";
}

export function activeMaintenanceTasks(
  database: Pick<typeof db, "select">,
  assetId: number,
) {
  return database
    .select({
      id: maintenanceTasks.id,
      technicianId: maintenanceTasks.technicianId,
    })
    .from(maintenanceTasks)
    .where(
      and(
        eq(maintenanceTasks.assetId, assetId),
        inArray(maintenanceTasks.status, activeMaintenanceStatuses),
      ),
    )
    .orderBy(asc(maintenanceTasks.id));
}
