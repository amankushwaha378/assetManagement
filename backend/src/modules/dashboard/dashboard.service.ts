import { db } from "@/db";
import {
  assets,
  assetStatusEnum,
  assetModels,
  softwareLicenses,
  departments,
  assetRequests,
  assetAssignments,
  assetReturns,
  damageReports,
  maintenanceTasks,
  assetTransfers,
  assetHistory,
  users,
} from "@/db/schema";
import { eq, and, sql, desc, count, inArray } from "drizzle-orm";
import type {
  DashboardMetricsResponse,
  DepartmentAllocationItem,
  WorkflowQueuesResponse,
  RecentActivityItem,
} from "./dashboard.schema";

export class DashboardService {
  // ==========================================
  // 1. OVERALL METRICS & BREAKDOWN
  // ==========================================
  async getMetrics(): Promise<DashboardMetricsResponse> {
    const warrantyDate = sql`(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date`;
    const assignmentDate = sql`(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date`;
    // 1.1 Total asset count & valuation
    const [assetTotals] = await db
      .select({
        totalCount: count(),
        totalValuation: sql<string>`COALESCE(SUM(${assets.purchaseCost}), 0)`,
        activeSites: sql<number>`COUNT(DISTINCT ${assets.locationId})::int`,
        activeWarrantyCount: sql<number>`(COUNT(*) FILTER (WHERE ${assets.warrantyExpiry} >= ${warrantyDate}))::int`,
        expiringWarrantyCount: sql<number>`(COUNT(*) FILTER (
          WHERE ${assets.warrantyExpiry} BETWEEN ${warrantyDate} AND (${warrantyDate} + 30)
        ))::int`,
      })
      .from(assets);

    // 1.2 Breakdown by asset status
    const statusRows = await db
      .select({
        status: assets.status,
        count: count(),
      })
      .from(assets)
      .groupBy(assets.status);

    const byStatus: Record<string, number> = {};
    for (const s of assetStatusEnum.enumValues) {
      byStatus[s] = 0;
    }
    for (const row of statusRows) {
      byStatus[row.status] = Number(row.count);
    }

    // 1.3 Breakdown by asset condition
    const conditionRows = await db
      .select({
        condition: assets.condition,
        count: count(),
      })
      .from(assets)
      .groupBy(assets.condition);

    const defaultConditions = [
      "NEW",
      "GOOD",
      "FAIR",
      "DAMAGED",
      "NON_FUNCTIONAL",
    ];
    const byCondition: Record<string, number> = {};
    for (const c of defaultConditions) {
      byCondition[c] = 0;
    }
    for (const row of conditionRows) {
      byCondition[row.condition] = Number(row.count);
    }

    // 1.4 Software license metrics
    const [licenseTotals] = await db
      .select({
        totalLicenses: count(),
        totalSeats: sql<string>`COALESCE(SUM(${softwareLicenses.totalSeats}), 0)`,
        seatsUsed: sql<string>`COALESCE(SUM(${softwareLicenses.seatsUsed}), 0)`,
        totalSpend: sql<string>`COALESCE(SUM(${softwareLicenses.cost}), 0)`,
      })
      .from(softwareLicenses);

    const [[custody], [requests], [maintenance], [people]] = await Promise.all([
      db
        .select({
          active: count(),
          unconfirmed: sql<number>`(COUNT(*) FILTER (WHERE NOT ${assetAssignments.receiptConfirmed}))::int`,
          overdue: sql<number>`(COUNT(*) FILTER (WHERE ${assetAssignments.expectedReturnDate} < ${assignmentDate}))::int`,
        })
        .from(assetAssignments)
        .where(sql`${assetAssignments.returnedAt} IS NULL`),
      db
        .select({
          total: count(),
          pending: sql<number>`(COUNT(*) FILTER (WHERE ${assetRequests.status} = 'PENDING'))::int`,
          approved: sql<number>`(COUNT(*) FILTER (WHERE ${assetRequests.status} = 'APPROVED'))::int`,
        })
        .from(assetRequests),
      db
        .select({
          total: count(),
          pending: sql<number>`(COUNT(*) FILTER (WHERE ${maintenanceTasks.status} = 'PENDING'))::int`,
          inProgress: sql<number>`(COUNT(*) FILTER (WHERE ${maintenanceTasks.status} = 'IN_PROGRESS'))::int`,
          completed: sql<number>`(COUNT(*) FILTER (WHERE ${maintenanceTasks.status} = 'COMPLETED'))::int`,
        })
        .from(maintenanceTasks),
      db
        .select({ active: count() })
        .from(users)
        .where(eq(users.isActive, true)),
    ]);

    return {
      assets: {
        totalCount: Number(assetTotals?.totalCount || 0),
        totalValuation: Number(assetTotals?.totalValuation || 0),
        activeSites: assetTotals?.activeSites ?? 0,
        activeWarrantyCount: assetTotals?.activeWarrantyCount ?? 0,
        expiringWarrantyCount: assetTotals?.expiringWarrantyCount ?? 0,
        byStatus,
        byCondition,
      },
      people: { active: people?.active ?? 0 },
      licenses: {
        totalLicenses: Number(licenseTotals?.totalLicenses || 0),
        totalSeats: Number(licenseTotals?.totalSeats || 0),
        seatsUsed: Number(licenseTotals?.seatsUsed || 0),
        totalSpend: Number(licenseTotals?.totalSpend || 0),
      },
      assignments: custody ?? { active: 0, unconfirmed: 0, overdue: 0 },
      requests: requests ?? { total: 0, pending: 0, approved: 0 },
      maintenance: maintenance ?? {
        total: 0,
        pending: 0,
        inProgress: 0,
        completed: 0,
      },
    };
  }

  // ==========================================
  // 2. DEPARTMENT ALLOCATION
  // ==========================================
  async getDepartmentAllocation(): Promise<DepartmentAllocationItem[]> {
    const rows = await db
      .select({
        departmentId: departments.id,
        departmentName: departments.name,
        assignedAssetCount: sql<string>`COUNT(${assets.id}) FILTER (WHERE ${assets.status} = 'ASSIGNED')`,
        totalValuation: sql<string>`COALESCE(SUM(${assets.purchaseCost}) FILTER (WHERE ${assets.status} = 'ASSIGNED'), 0)`,
      })
      .from(departments)
      .leftJoin(assets, eq(departments.id, assets.departmentId))
      .groupBy(departments.id, departments.name)
      .orderBy(departments.name);

    return rows.map((r) => ({
      departmentId: r.departmentId,
      departmentName: r.departmentName,
      assignedAssetCount: Number(r.assignedAssetCount || 0),
      totalValuation: Number(r.totalValuation || 0),
    }));
  }

  // ==========================================
  // 3. NEEDS ATTENTION
  // ==========================================
  async getWorkflowQueues(): Promise<WorkflowQueuesResponse> {
    const [reqCount] = await db
      .select({ count: count() })
      .from(assetRequests)
      .where(eq(assetRequests.status, "PENDING"));

    const [returnCount] = await db
      .select({ count: count() })
      .from(assetReturns)
      .where(
        inArray(assetReturns.status, ["INITIATED", "RECEIVED", "INSPECTED"]),
      );

    const [damageCount] = await db
      .select({ count: count() })
      .from(damageReports)
      .where(eq(damageReports.status, "PENDING"));

    const [maintCount] = await db
      .select({ count: count() })
      .from(maintenanceTasks)
      .where(eq(maintenanceTasks.status, "IN_PROGRESS"));

    const [transCount] = await db
      .select({ count: count() })
      .from(assetTransfers)
      .where(eq(assetTransfers.status, "PENDING"));

    return {
      pendingRequests: Number(reqCount?.count || 0),
      pendingReturns: Number(returnCount?.count || 0),
      pendingDamageReports: Number(damageCount?.count || 0),
      inProgressMaintenance: Number(maintCount?.count || 0),
      pendingTransfers: Number(transCount?.count || 0),
    };
  }

  // ==========================================
  // 4. RECENT ACTIVITY TIMELINE
  // ==========================================
  async getRecentActivity(limit: number = 10): Promise<RecentActivityItem[]> {
    const rows = await db
      .select({
        id: assetHistory.id,
        assetId: assetHistory.assetId,
        assetTag: assets.assetTag,
        manufacturer: assetModels.manufacturer,
        modelName: assetModels.modelName,
        actorId: assetHistory.actorId,
        actorFirstName: users.firstName,
        actorLastName: users.lastName,
        actorEmail: users.email,
        eventType: assetHistory.eventType,
        description: assetHistory.description,
        oldValue: assetHistory.oldValue,
        newValue: assetHistory.newValue,
        createdAt: assetHistory.createdAt,
      })
      .from(assetHistory)
      .innerJoin(assets, eq(assetHistory.assetId, assets.id))
      .innerJoin(assetModels, eq(assets.modelId, assetModels.id))
      .leftJoin(users, eq(assetHistory.actorId, users.id))
      .orderBy(desc(assetHistory.createdAt))
      .limit(limit);

    return rows.map((r) => ({
      id: r.id,
      assetId: r.assetId,
      assetTag: r.assetTag,
      manufacturer: r.manufacturer,
      modelName: r.modelName,
      actorId: r.actorId,
      actorName:
        r.actorFirstName && r.actorLastName
          ? `${r.actorFirstName} ${r.actorLastName}`
          : "System",
      actorEmail: r.actorEmail,
      eventType: r.eventType,
      description: r.description,
      oldValue: r.oldValue,
      newValue: r.newValue,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}

export const dashboardService = new DashboardService();
