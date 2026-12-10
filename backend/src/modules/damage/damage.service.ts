import { eq, and, desc, sql, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { auditValues } from "@/modules/audit/audit-values";
import {
  damageReports,
  maintenanceTasks,
  assets,
  assetHistory,
  assetAssignments,
  users,
} from "@/db/schema";
import {
  CreateDamageReportInput,
  ReviewDamageReportInput,
  ListDamageReportsQuery,
} from "./damage.schema";
import { AuthUser, DataScope, AppError } from "@/common/types";
import { socketService } from "@/common/services/socket.service";
import { findOpenDamageReport } from "./open-report";

export class DamageService {
  // ==========================================
  // CREATE DAMAGE / LOSS REPORT
  // ==========================================

  async createDamageReport(input: CreateDamageReportInput, currentUser: AuthUser) {
    const asset = await db.query.assets.findFirst({
      where: eq(assets.id, input.assetId),
      with: {
        model: true,
      },
    });

    if (!asset) {
      throw new AppError("Asset not found", 404);
    }

    const [newReport] = await db.transaction(async (tx) => {
      // Serialize report creation with return inspection and other reports for this asset.
      const [lockedAsset] = await tx.select({ status: assets.status, condition: assets.condition }).from(assets)
        .where(eq(assets.id, input.assetId)).for("no key update");
      if (!lockedAsset) throw new AppError("Asset not found", 404);

      const custody = await tx.query.assetAssignments.findFirst({
        where: and(eq(assetAssignments.assetId, input.assetId), isNull(assetAssignments.returnedAt)),
        columns: { assignedTo: true, receiptConfirmed: true },
      });
      const operator = currentUser.roles.some((role) => role === "ADMIN" || role === "ASSET_MANAGER");
      const isHolder = custody?.assignedTo === currentUser.id;
      if (!operator && !isHolder) {
        throw new AppError("Only the current asset holder can report damage or loss", 403);
      }
      if (isHolder && !custody.receiptConfirmed) {
        throw new AppError("Confirm receipt of this asset before reporting damage or loss", 409);
      }
      if (lockedAsset.status === "RETIRED") {
        throw new AppError("Cannot file a damage report for a retired asset", 400);
      }
      if (await findOpenDamageReport(tx, input.assetId)) {
        throw new AppError("This asset already has an open damage or loss report", 409);
      }

      // 1. Insert damage report
      const [report] = await tx
        .insert(damageReports)
        .values({
          assetId: input.assetId,
          reportedBy: currentUser.id,
          reportType: input.reportType,
          maintenanceType: input.reportType === "DAMAGE" ? input.maintenanceType : null,
          description: input.description,
          incidentDate: input.incidentDate,
          status: "PENDING",
        })
        .returning();

      // 2. Update asset status & condition
      const isLoss = input.reportType === "LOSS";
      const nextStatus = isLoss ? "LOST" : "UNDER_REPAIR";
      await tx
        .update(assets)
        .set({
          status: nextStatus,
          condition: isLoss ? undefined : "DAMAGED",
          updatedAt: new Date(),
        })
        .where(eq(assets.id, input.assetId));

      // 3. Log event in asset history
      await tx.insert(assetHistory).values({
        assetId: input.assetId,
        actorId: currentUser.id,
        eventType: isLoss ? "REPORTED_LOST" : "DAMAGED",
        description: `Damage/Loss report (#${report?.id ?? ""}) filed by ${currentUser.firstName} ${currentUser.lastName}: "${input.description}". Incident date: ${input.incidentDate}`,
        ...auditValues(lockedAsset, {
          status: nextStatus,
          condition: isLoss ? lockedAsset.condition : "DAMAGED",
          damageReportStatus: "PENDING",
        }),
      });

      return [report];
    });

    if (!newReport) {
      throw new AppError("Failed to file damage report", 500);
    }

    // Real-time notification to Asset Managers and Admins
    const event = {
      reportId: newReport.id,
      assetId: asset.id,
      assetTag: asset.assetTag,
      modelName: `${asset.model.manufacturer} ${asset.model.modelName}`,
      reportType: input.reportType,
      reportedBy: `${currentUser.firstName} ${currentUser.lastName}`,
    };
    socketService.emitToRole("ASSET_MANAGER", "damage_reported", event);
    socketService.emitToRole("ADMIN", "damage_reported", event);
    return newReport;
  }

  // ==========================================
  // LIST DAMAGE REPORTS (SCOPED)
  // ==========================================

  async listDamageReports(
    query: ListDamageReportsQuery,
    currentUser: AuthUser,
    dataScope: DataScope
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [];

    // Scope condition
    if (dataScope === "OWN") {
      conditions.push(eq(damageReports.reportedBy, currentUser.id));
    } else if (dataScope === "TEAM") {
      if (currentUser.departmentId) {
        // Find users in the same department
        const teamUsers = await db.query.users.findMany({
          where: eq(users.departmentId, currentUser.departmentId),
          columns: { id: true },
        });
        const userIds = teamUsers.map((u) => u.id);
        if (userIds.length > 0) {
          conditions.push(inArray(damageReports.reportedBy, userIds));
        } else {
          conditions.push(eq(damageReports.reportedBy, currentUser.id));
        }
      } else {
        conditions.push(eq(damageReports.reportedBy, currentUser.id));
      }
    }

    // Filter by status
    if (query.status) {
      conditions.push(eq(damageReports.status, query.status));
    }

    // Filter by reportType
    if (query.reportType) {
      conditions.push(eq(damageReports.reportType, query.reportType));
    }

    // Filter by assetId
    if (query.assetId) {
      conditions.push(eq(damageReports.assetId, query.assetId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [reports, totalCountResult] = await Promise.all([
      db.query.damageReports.findMany({
        where: whereClause,
        limit,
        offset,
        orderBy: [desc(damageReports.createdAt)],
        with: {
          asset: {
            with: {
              model: true,
              location: true,
            },
          },
          reportedBy: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          reviewedBy: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          maintenanceTasks: true,
        },
      }),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(damageReports)
        .where(whereClause),
    ]);

    const total = totalCountResult[0]?.count ?? 0;
    const totalPages = Math.ceil(total / limit);

    return {
      reports,
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  // ==========================================
  // GET DAMAGE REPORT BY ID
  // ==========================================

  async getDamageReportById(id: number, currentUser: AuthUser) {
    const report = await db.query.damageReports.findFirst({
      where: eq(damageReports.id, id),
      with: {
        asset: {
          with: {
            model: true,
            location: true,
          },
        },
        reportedBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            departmentId: true,
          },
        },
        reviewedBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        maintenanceTasks: {
          with: {
            technician: {
              columns: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!report) {
      throw new AppError("Damage report not found", 404);
    }

    const isAdminOrAM =
      currentUser.roles.includes("ADMIN") ||
      currentUser.roles.includes("ASSET_MANAGER");

    if (!isAdminOrAM) {
      if (currentUser.roles.includes("MANAGER")) {
        if (report.reportedBy.departmentId !== currentUser.departmentId) {
          throw new AppError("You do not have permission to view this damage report", 403);
        }
      } else {
        if (report.reportedBy.id !== currentUser.id) {
          throw new AppError("You do not have permission to view this damage report", 403);
        }
      }
    }

    return report;
  }

  // ==========================================
  // REVIEW DAMAGE REPORT (ADMIN / ASSET MANAGER)
  // ==========================================

  async reviewDamageReport(id: number, input: ReviewDamageReportInput, currentUser: AuthUser) {
    const reference = await db.query.damageReports.findFirst({
      where: eq(damageReports.id, id),
      columns: { assetId: true },
    });

    if (!reference) throw new AppError("Damage report not found", 404);

    const updated = await db.transaction(async (tx) => {
      const [asset] = await tx.select({ status: assets.status }).from(assets)
        .where(eq(assets.id, reference.assetId)).for("no key update");
      if (!asset) throw new AppError("Asset not found", 404);
      const [report] = await tx.select().from(damageReports).where(eq(damageReports.id, id)).for("no key update");
      if (!report) throw new AppError("Damage report not found", 404);
      if (report.status === "RESOLVED" || report.status === "REJECTED") {
        throw new AppError(`Damage report is already closed with status: ${report.status}`, 400);
      }
      const previous = { status: asset.status, damageReportStatus: report.status, resolution: report.resolution };
      const reviewed = { damageReportStatus: input.status, resolution: input.resolution };
      // 1. Update report
      const [updatedReport] = await tx
        .update(damageReports)
        .set({
          status: input.status,
          resolution: input.resolution,
          reviewedBy: currentUser.id,
          updatedAt: new Date(),
        })
        .where(eq(damageReports.id, id))
        .returning();
      if (!updatedReport) throw new AppError("Damage report not found", 404);

      // 2. If createMaintenanceTask is requested and report is approved/under review
      if (input.createMaintenanceTask && (input.status === "RESOLVED" || input.status === "UNDER_REVIEW")) {
        const [task] = await tx
          .insert(maintenanceTasks)
          .values({
            assetId: report.assetId,
            damageReportId: report.id,
            technicianId: input.technicianId || null,
            assignedBy: currentUser.id,
            maintenanceType: input.maintenanceType ?? report.maintenanceType ?? "CORRECTIVE",
            description: `Auto-generated from Damage Report #${report.id}: ${input.resolution}`,
            status: "PENDING",
            cost: "0.00",
          })
          .returning();

        // Asset enters repair
        await tx
          .update(assets)
          .set({
            status: "UNDER_REPAIR",
            updatedAt: new Date(),
          })
          .where(eq(assets.id, report.assetId));

        await tx.insert(assetHistory).values({
          assetId: report.assetId,
          actorId: currentUser.id,
          eventType: "STATUS_CHANGED",
          description: `Asset placed UNDER_REPAIR. Maintenance task #${task?.id ?? ""} scheduled from Damage Report #${report.id}.`,
          ...auditValues(previous, { ...reviewed, status: "UNDER_REPAIR", maintenanceStatus: "PENDING" }),
        });
      } else if (input.status === "REJECTED") {
        // If rejected, check active assignment to restore appropriate status
        const activeAssignment = await tx.query.assetAssignments.findFirst({
          where: and(
            eq(assetAssignments.assetId, report.assetId),
            sql`${assetAssignments.returnedAt} IS NULL`
          ),
        });

        const restoredStatus = activeAssignment ? "ASSIGNED" : "AVAILABLE";
        await tx
          .update(assets)
          .set({
            status: restoredStatus,
            updatedAt: new Date(),
          })
          .where(eq(assets.id, report.assetId));

        await tx.insert(assetHistory).values({
          assetId: report.assetId,
          actorId: currentUser.id,
          eventType: "STATUS_CHANGED",
          description: `Damage report #${report.id} was REJECTED by ${currentUser.firstName} ${currentUser.lastName}. Asset status restored to ${restoredStatus}. Reason: "${input.resolution}"`,
          ...auditValues(previous, { ...reviewed, status: restoredStatus }),
        });
      } else {
        await tx.insert(assetHistory).values({
          assetId: report.assetId,
          actorId: currentUser.id,
          eventType: "STATUS_CHANGED",
          description: `Damage report #${report.id} status updated to ${input.status}. Resolution: "${input.resolution}"`,
          ...auditValues(previous, reviewed),
        });
      }

      return updatedReport;
    });

    // Notify the reporter
    socketService.emitToUser(updated.reportedBy, "damage_report_reviewed", {
      reportId: updated.id,
      assetId: updated.assetId,
      status: input.status,
      resolution: input.resolution,
    });

    return updated;
  }
}

export const damageService = new DamageService();
