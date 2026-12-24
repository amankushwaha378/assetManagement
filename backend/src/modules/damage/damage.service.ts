import { eq, and, desc, sql, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { managedDepartmentMembers } from "@/common/utils/managed-department-members";
import { auditValues } from "@/modules/audit/audit-values";
import {
  activeMaintenanceStatuses,
  activeMaintenanceTasks,
  requiresRepair,
} from "@/modules/assets/asset-lifecycle";
import {
  damageReports,
  maintenanceTasks,
  assets,
  assetHistory,
  assetAssignments,
  assetReturns,
  notifications,
  openReturnStatuses,
} from "@/db/schema";
import {
  CreateDamageReportInput,
  ReviewDamageReportInput,
  ListDamageReportsQuery,
} from "./damage.schema";
import { AuthUser, AppError } from "@/common/types";
import { socketService } from "@/common/services/socket.service";
import { findOpenDamageReport } from "./open-report";

export class DamageService {
  private readScope(user: AuthUser) {
    if (user.roles.includes("ADMIN") || user.roles.includes("ASSET_MANAGER"))
      return undefined;
    const own = eq(damageReports.reportedBy, user.id);
    if (!user.roles.includes("MANAGER")) return own;
    return or(
      own,
      inArray(damageReports.reportedBy, managedDepartmentMembers(user.id)),
    );
  }

  // ==========================================
  // CREATE DAMAGE / LOSS REPORT
  // ==========================================

  async createDamageReport(
    input: CreateDamageReportInput,
    currentUser: AuthUser,
  ) {
    const asset = await db.query.assets.findFirst({
      where: eq(assets.id, input.assetId),
      with: {
        model: true,
      },
    });

    if (!asset) {
      throw new AppError("Asset not found", 404);
    }

    const { newReport, affectedUsers } = await db.transaction(async (tx) => {
      // Serialize report creation with return inspection and other reports for this asset.
      const [lockedAsset] = await tx
        .select({ status: assets.status, condition: assets.condition })
        .from(assets)
        .where(eq(assets.id, input.assetId))
        .for("no key update");
      if (!lockedAsset) throw new AppError("Asset not found", 404);

      const custody = await tx.query.assetAssignments.findFirst({
        where: and(
          eq(assetAssignments.assetId, input.assetId),
          isNull(assetAssignments.returnedAt),
        ),
        columns: { assignedTo: true, receiptConfirmed: true },
      });
      const operator = currentUser.roles.some(
        (role) => role === "ADMIN" || role === "ASSET_MANAGER",
      );
      const isHolder = custody?.assignedTo === currentUser.id;
      if (!operator && !isHolder) {
        throw new AppError(
          "Only the current asset holder can report damage or loss",
          403,
        );
      }
      if (isHolder && !custody.receiptConfirmed) {
        throw new AppError(
          "Confirm receipt of this asset before reporting damage or loss",
          409,
        );
      }
      if (lockedAsset.status === "RETIRED") {
        throw new AppError(
          "Cannot file a damage report for a retired asset",
          400,
        );
      }
      if (lockedAsset.status === "LOST") {
        throw new AppError(
          "Cannot report damage or loss for an asset already marked lost",
          409,
        );
      }
      if (await findOpenDamageReport(tx, input.assetId)) {
        throw new AppError(
          "This asset already has an open damage or loss report",
          409,
        );
      }

      // 1. Insert damage report
      const [report] = await tx
        .insert(damageReports)
        .values({
          assetId: input.assetId,
          reportedBy: currentUser.id,
          reportType: input.reportType,
          maintenanceType:
            input.reportType === "DAMAGE" ? input.maintenanceType : null,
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

      const affectedUsers = new Set<number>();
      if (isLoss) {
        if (custody) affectedUsers.add(custody.assignedTo);
        const activeTasks = await tx
          .select({ technicianId: maintenanceTasks.technicianId })
          .from(maintenanceTasks)
          .where(
            and(
              eq(maintenanceTasks.assetId, input.assetId),
              inArray(maintenanceTasks.status, ["PENDING", "IN_PROGRESS"]),
            ),
          );
        for (const { technicianId } of activeTasks)
          if (technicianId !== null) affectedUsers.add(technicianId);
      }
      return { newReport: report, affectedUsers };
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
    for (const userId of affectedUsers)
      socketService.emitToUser(userId, "damage_reported", event);
    return newReport;
  }

  // ==========================================
  // LIST DAMAGE REPORTS (SCOPED)
  // ==========================================

  async listDamageReports(
    query: ListDamageReportsQuery,
    currentUser: AuthUser,
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [];

    const scope = this.readScope(currentUser);
    if (scope) conditions.push(scope);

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
        orderBy: [desc(damageReports.createdAt), desc(damageReports.id)],
        with: {
          asset: {
            with: {
              model: true,
              maintenanceTasks: {
                columns: { id: true },
                where: inArray(
                  maintenanceTasks.status,
                  activeMaintenanceStatuses,
                ),
                limit: 1,
              },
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
      where: and(eq(damageReports.id, id), this.readScope(currentUser)),
      with: {
        asset: {
          with: {
            model: true,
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

    return report;
  }

  // ==========================================
  // REVIEW DAMAGE REPORT (ADMIN / ASSET MANAGER)
  // ==========================================

  async reviewDamageReport(
    id: number,
    input: ReviewDamageReportInput,
    currentUser: AuthUser,
  ) {
    const reference = await db.query.damageReports.findFirst({
      where: eq(damageReports.id, id),
      columns: { assetId: true },
    });

    if (!reference) throw new AppError("Damage report not found", 404);

    const { updated, affectedUsers } = await db.transaction(async (tx) => {
      const [asset] = await tx
        .select({ status: assets.status, condition: assets.condition })
        .from(assets)
        .where(eq(assets.id, reference.assetId))
        .for("no key update");
      if (!asset) throw new AppError("Asset not found", 404);
      const [report] = await tx
        .select()
        .from(damageReports)
        .where(eq(damageReports.id, id))
        .for("no key update");
      if (!report) throw new AppError("Damage report not found", 404);
      if (report.status === "RESOLVED" || report.status === "REJECTED") {
        throw new AppError(
          `Damage report is already closed with status: ${report.status}`,
          400,
        );
      }
      const isLoss = report.reportType === "LOSS";
      if (!isLoss && input.status === "RESOLVED" && !input.createMaintenanceTask && !input.verifiedCondition) {
        const linkedTask = await tx.query.maintenanceTasks.findFirst({
          columns: { id: true },
          where: and(
            eq(maintenanceTasks.damageReportId, report.id),
            inArray(maintenanceTasks.status, activeMaintenanceStatuses),
          ),
        });
        if (!linkedTask) {
          throw new AppError("Select the verified asset condition before resolving this damage report.", 422);
        }
      }
      const restoreAfterResolution =
        !isLoss &&
        input.status === "RESOLVED" &&
        asset.status === "UNDER_REPAIR";
      if (input.createMaintenanceTask && (isLoss || asset.status === "LOST")) {
        throw new AppError("Cannot schedule maintenance for a lost asset", 409);
      }
      if (asset.status === "RETIRED" && input.createMaintenanceTask) {
        throw new AppError(
          "Cannot schedule maintenance for a retired asset",
          409,
        );
      }
      const now = new Date();
      const affectedUsers = new Set<number>([report.reportedBy]);
      const previous = {
        ...asset,
        damageReportStatus: report.status,
        resolution: report.resolution,
      };
      const reviewed = {
        damageReportStatus: input.status,
        resolution: input.resolution,
      };
      // 1. Update report
      const [updatedReport] = await tx
        .update(damageReports)
        .set({
          status: input.status,
          resolution: input.resolution,
          reviewedBy: currentUser.id,
          updatedAt: now,
        })
        .where(eq(damageReports.id, id))
        .returning();
      if (!updatedReport) throw new AppError("Damage report not found", 404);

      // 2. If createMaintenanceTask is requested and report is approved/under review
      if (isLoss && input.status === "RESOLVED") {
        const [closedAssignment] = await tx
          .update(assetAssignments)
          .set({ returnedAt: now, lossReportId: report.id })
          .where(
            and(
              eq(assetAssignments.assetId, report.assetId),
              isNull(assetAssignments.returnedAt),
            ),
          )
          .returning({
            id: assetAssignments.id,
            assignedTo: assetAssignments.assignedTo,
          });
        const cancelledTasks = await tx
          .update(maintenanceTasks)
          .set({ status: "CANCELLED" })
          .where(
            and(
              eq(maintenanceTasks.assetId, report.assetId),
              inArray(maintenanceTasks.status, ["PENDING", "IN_PROGRESS"]),
            ),
          )
          .returning({
            id: maintenanceTasks.id,
            technicianId: maintenanceTasks.technicianId,
          });

        const effects = [];
        if (closedAssignment) {
          affectedUsers.add(closedAssignment.assignedTo);
          effects.push(
            `Closed assignment #${closedAssignment.id} due to loss.`,
          );
          const cancelledReturns = await tx
            .update(assetReturns)
            .set({ status: "CANCELLED" })
            .where(
              and(
                eq(assetReturns.assignmentId, closedAssignment.id),
                inArray(assetReturns.status, openReturnStatuses),
              ),
            )
            .returning({ id: assetReturns.id });
          for (const record of cancelledReturns)
            effects.push(`Cancelled return RET-${record.id}.`);
          await tx.insert(notifications).values({
            userId: closedAssignment.assignedTo,
            title: "Asset Assignment Closed",
            message: `Your assignment was closed after the team resolved loss report #${report.id}.`,
            notificationType: "DAMAGE",
          });
        }
        for (const task of cancelledTasks) {
          effects.push(`Cancelled maintenance task #${task.id}.`);
          if (task.technicianId !== null) affectedUsers.add(task.technicianId);
        }
        await tx
          .update(assets)
          .set({ status: "LOST", updatedAt: now })
          .where(eq(assets.id, report.assetId));
        await tx.insert(assetHistory).values({
          assetId: report.assetId,
          actorId: currentUser.id,
          eventType: "STATUS_CHANGED",
          description: [
            `Loss report #${report.id} resolved.`,
            ...effects,
            `Resolution: "${input.resolution}"`,
          ].join(" "),
          ...auditValues(previous, { ...reviewed, status: "LOST" }),
        });
      } else if (
        input.createMaintenanceTask &&
        (input.status === "RESOLVED" || input.status === "UNDER_REVIEW")
      ) {
        const [existingTask] = await activeMaintenanceTasks(
          tx,
          report.assetId,
        ).limit(1);
        if (existingTask) {
          throw new AppError(
            `This asset already has an open maintenance task (MNT-${existingTask.id}).`,
            409,
          );
        }
        const [task] = await tx
          .insert(maintenanceTasks)
          .values({
            assetId: report.assetId,
            damageReportId: report.id,
            technicianId: input.technicianId || null,
            assignedBy: currentUser.id,
            maintenanceType:
              input.maintenanceType ?? report.maintenanceType ?? "CORRECTIVE",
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
          ...auditValues(previous, {
            ...reviewed,
            status: "UNDER_REPAIR",
            maintenanceStatus: "PENDING",
          }),
        });
      } else if (
        asset.status !== "RETIRED" &&
        (restoreAfterResolution ||
          (input.status === "REJECTED" && (isLoss || asset.status !== "LOST")))
      ) {
        const activeAssignment = await tx.query.assetAssignments.findFirst({
          where: and(
            eq(assetAssignments.assetId, report.assetId),
            sql`${assetAssignments.returnedAt} IS NULL`,
          ),
        });

        const activeTasks = await activeMaintenanceTasks(tx, report.assetId);
        const condition = isLoss
          ? asset.condition
          : (input.verifiedCondition ?? asset.condition);
        const openIncident = await findOpenDamageReport(tx, report.assetId);
        if (activeAssignment) affectedUsers.add(activeAssignment.assignedTo);
        for (const { technicianId } of activeTasks)
          if (technicianId !== null) affectedUsers.add(technicianId);
        const needsRepair =
          activeTasks.length > 0 || openIncident || requiresRepair(condition);
        const restoredStatus = needsRepair
          ? "UNDER_REPAIR"
          : activeAssignment
            ? "ASSIGNED"
            : "AVAILABLE";
        await tx
          .update(assets)
          .set({
            status: restoredStatus,
            condition,
            updatedAt: new Date(),
          })
          .where(eq(assets.id, report.assetId));

        await tx.insert(assetHistory).values({
          assetId: report.assetId,
          actorId: currentUser.id,
          eventType: "STATUS_CHANGED",
          description: restoreAfterResolution
            ? `Damage report #${report.id} status updated to RESOLVED. Resolution: "${input.resolution}"`
            : `Damage report #${report.id} was REJECTED by ${currentUser.firstName} ${currentUser.lastName}. Asset status restored to ${restoredStatus}. Reason: "${input.resolution}"`,
          ...auditValues(previous, {
            ...reviewed,
            status: restoredStatus,
            condition,
          }),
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

      return { updated: updatedReport, affectedUsers };
    });

    // Notify the reporter
    const event = {
      reportId: updated.id,
      assetId: updated.assetId,
      status: input.status,
      resolution: input.resolution,
    };
    for (const userId of affectedUsers)
      socketService.emitToUser(userId, "damage_report_reviewed", event);
    socketService.emitToRole("ASSET_MANAGER", "damage_report_reviewed", event);
    socketService.emitToRole("ADMIN", "damage_report_reviewed", event);

    return updated;
  }
}

export const damageService = new DamageService();
