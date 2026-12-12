import { db } from "@/db";
import { auditValues } from "@/modules/audit/audit-values";
import { todayDate } from "@/common/utils/calendar-date.util";
import { findOpenDamageReport } from "@/modules/damage/open-report";
import {
  assetReturns,
  assetAssignments,
  assets,
  users,
  assetHistory,
  notifications,
  damageReports,
  openReturnStatuses,
} from "@/db/schema";
import { eq, and, desc, count, inArray, isNull } from "drizzle-orm";
import { AppError } from "@/common/types";
import type { AuthUser, DataScope } from "@/common/types";
import { socketService } from "@/common/services/socket.service";
import type {
  InitiateReturnInput,
  InspectReturnInput,
  ListReturnsQuery,
} from "./returns.schema";

const personColumns = { id: true, firstName: true, lastName: true } as const;
type ReturnTransition = { status: "RECEIVED" | "CANCELLED" } |
  { status: "INSPECTED"; inspection: InspectReturnInput };

export class ReturnsService {
  // ==========================================
  // INITIATE RETURN (EMPLOYEE)
  // ==========================================

  async initiateReturn(input: InitiateReturnInput, currentUser: AuthUser) {
    const assignment = await db.query.assetAssignments.findFirst({
      where: eq(assetAssignments.id, input.assignmentId),
      with: {
        asset: {
          with: {
            model: true,
          },
        },
      },
    });

    if (!assignment) {
      throw new AppError("Assignment record not found", 404);
    }

    if (assignment.returnedAt !== null) {
      throw new AppError("This asset has already been returned and closed", 400);
    }

    // Only the custodian employee or Admin/Asset Manager can initiate return
    const isOwner = assignment.assignedTo === currentUser.id;
    const isPrivileged =
      currentUser.roles.includes("ADMIN") ||
      currentUser.roles.includes("ASSET_MANAGER");

    if (!isOwner && !isPrivileged) {
      throw new AppError("You can only initiate returns for assets in your own custody", 403);
    }

    const [newReturn] = await db.transaction(async (tx) => {
      const [asset] = await tx.select({ status: assets.status }).from(assets)
        .where(eq(assets.id, assignment.assetId)).for("no key update");
      if (asset?.status === "LOST") throw new AppError("Cannot start a return for a lost asset", 409);
      // Serialize initiation for the assignment and recheck custody inside the transaction.
      const [custody] = await tx.select({ returnedAt: assetAssignments.returnedAt })
        .from(assetAssignments).where(eq(assetAssignments.id, assignment.id)).for("update");
      if (!custody || custody.returnedAt) {
        throw new AppError("This asset has already been returned and closed", 409);
      }
      const activeReturn = await tx.query.assetReturns.findFirst({
        where: and(eq(assetReturns.assignmentId, assignment.id), inArray(assetReturns.status, openReturnStatuses)),
      });
      if (activeReturn) {
        throw new AppError("A return workflow is already in progress for this asset assignment", 409);
      }

      const [record] = await tx
        .insert(assetReturns)
        .values({
          assignmentId: input.assignmentId,
          initiatedBy: currentUser.id,
          reason: input.reason,
          expectedReturnDate: input.expectedReturnDate || null,
          status: "INITIATED",
        })
        .returning();

      // Log in audit history
      await tx.insert(assetHistory).values({
        assetId: assignment.assetId,
        actorId: currentUser.id,
        eventType: "STATUS_CHANGED",
        description: `Return initiated by ${currentUser.firstName} ${currentUser.lastName}. Reason: "${input.reason}"`,
        ...auditValues({}, { returnStatus: "INITIATED" }),
      });

      return [record];
    });

    if (!newReturn) {
      throw new AppError("Failed to initiate asset return", 500);
    }

    // Real-time alert to Asset Managers
    socketService.emitToRole("ASSET_MANAGER", "return_initiated", {
      returnId: newReturn.id,
      assetTag: assignment.asset.assetTag,
      modelName: `${assignment.asset.model.manufacturer} ${assignment.asset.model.modelName}`,
      initiatedBy: `${currentUser.firstName} ${currentUser.lastName}`,
    });

    return newReturn;
  }

  // ==========================================
  // INSPECT & COMPLETE RETURN (ASSET MANAGER & ADMIN)
  // ==========================================

  async transitionReturn(returnId: number, change: ReturnTransition, currentUser: AuthUser) {
    return db.transaction(async (tx) => {
      const reference = await tx.query.assetReturns.findFirst({
        where: eq(assetReturns.id, returnId), with: { assignment: { columns: { assetId: true } } },
      });
      if (!reference) throw new AppError("Return record not found", 404);
      const [asset] = await tx.select({ status: assets.status }).from(assets)
        .where(eq(assets.id, reference.assignment.assetId)).for("no key update");
      if (asset?.status === "LOST" && change.status !== "CANCELLED") {
        throw new AppError("Cannot process a return for a lost asset", 409);
      }
      await tx.select({ id: assetReturns.id }).from(assetReturns).where(eq(assetReturns.id, returnId)).for("no key update");
      const record = await tx.query.assetReturns.findFirst({
        where: eq(assetReturns.id, returnId),
        with: { assignment: { columns: { assetId: true, returnedAt: true } } },
      });
      if (!record) throw new AppError("Return record not found", 404);
      const needsInspection = record.status === "INSPECTED" && (!record.inspectionOutcome || !record.inspectedCondition);
      const previousStatus = change.status === "INSPECTED" ? (needsInspection ? "INSPECTED" : "RECEIVED") : "INITIATED";
      if (record.status !== previousStatus || record.assignment.returnedAt) {
        throw new AppError("This return is no longer at the required stage", 409);
      }

      const now = new Date();
      const [updated] = await tx.update(assetReturns).set({
        status: change.status,
        ...(change.status === "RECEIVED" && { receivedBy: currentUser.id, receivedAt: now }),
        ...(change.status === "INSPECTED" && {
          inspectedBy: currentUser.id,
          inspectedAt: now,
          inspectedCondition: change.inspection.inspectedCondition,
          inspectionNotes: change.inspection.inspectionNotes || null,
          inspectionOutcome: change.inspection.outcome,
        }),
      }).where(and(eq(assetReturns.id, returnId), eq(assetReturns.status, previousStatus))).returning();
      if (!updated) throw new AppError("This return was updated by another operator", 409);

      const description = {
        RECEIVED: "Physical receipt confirmed",
        INSPECTED: "Return inspection saved",
        CANCELLED: "Return cancelled",
      }[change.status];
      await tx.insert(assetHistory).values({
        assetId: record.assignment.assetId,
        actorId: currentUser.id,
        eventType: "STATUS_CHANGED",
        description: `${description} for RET-${returnId}`,
        ...auditValues({
          returnStatus: record.status,
          inspectedCondition: record.inspectedCondition,
          inspectionOutcome: record.inspectionOutcome,
          inspectionNotes: record.inspectionNotes,
        }, {
          returnStatus: updated.status,
          inspectedCondition: updated.inspectedCondition,
          inspectionOutcome: updated.inspectionOutcome,
          inspectionNotes: updated.inspectionNotes,
        }),
      });
      return updated;
    });
  }

  async inspectReturn(returnId: number, input: InspectReturnInput | undefined, currentUser: AuthUser) {
    const returnRecord = await db.query.assetReturns.findFirst({
      where: eq(assetReturns.id, returnId),
      with: {
        assignment: {
          with: {
            asset: {
              with: {
                model: true,
              },
            },
            assignedTo: true,
          },
        },
      },
    });

    if (!returnRecord) {
      throw new AppError("Return record not found", 404);
    }

    if (returnRecord.status === "COMPLETED" || returnRecord.status === "CANCELLED") {
      throw new AppError(
        `Cannot inspect return record that has already been [${returnRecord.status}]`,
        400
      );
    }

    const saved = returnRecord.status === "INSPECTED" && returnRecord.inspectedCondition && returnRecord.inspectionOutcome
      ? { inspectedCondition: returnRecord.inspectedCondition, inspectionNotes: returnRecord.inspectionNotes ?? undefined, outcome: returnRecord.inspectionOutcome }
      : undefined;
    const inspection = saved ?? input;
    if (!inspection) throw new AppError("Save an inspection before completing this return", 409);

    const assignment = returnRecord.assignment;
    const asset = assignment.asset;
    const nextStatus = inspection.outcome === "DAMAGE" ? "UNDER_REPAIR" : inspection.outcome;

    // Atomic transaction: close return, stamp returned_at on custody, update asset condition/status, write audit
    const result = await db.transaction(async (tx) => {
      const [previousAsset] = await tx.select({ status: assets.status, condition: assets.condition })
        .from(assets).where(eq(assets.id, asset.id)).for("no key update");
      if (!previousAsset) throw new AppError("Asset not found", 404);
      if (previousAsset.status === "LOST") throw new AppError("Cannot complete a return for a lost asset", 409);
      const now = new Date();
      // 1. Mark return record COMPLETED with inspection details
      const [completedReturn] = await tx
        .update(assetReturns)
        .set({
          status: "COMPLETED",
          receivedBy: returnRecord.receivedBy ?? currentUser.id,
          receivedAt: returnRecord.receivedAt ?? now,
          inspectedBy: saved ? returnRecord.inspectedBy : currentUser.id,
          inspectedAt: saved ? returnRecord.inspectedAt : now,
          inspectedCondition: inspection.inspectedCondition,
          inspectionNotes: inspection.inspectionNotes || null,
          inspectionOutcome: inspection.outcome,
        })
        .where(and(eq(assetReturns.id, returnId), eq(assetReturns.status, returnRecord.status)))
        .returning();
      if (!completedReturn) throw new AppError("This return was updated by another operator", 409);

      // 2. Close assignment custody: stamp returned_at = NOW() (releases Partial Unique Index!)
      const [closedAssignment] = await tx
        .update(assetAssignments)
        .set({
          returnedAt: new Date(),
        })
        .where(and(eq(assetAssignments.id, assignment.id), isNull(assetAssignments.returnedAt)))
        .returning({ id: assetAssignments.id });
      if (!closedAssignment) throw new AppError("This assignment is already closed", 409);

      // 3. Update physical asset: route status (AVAILABLE, UNDER_REPAIR, etc.) and condition
      await tx
        .update(assets)
        .set({
          status: nextStatus,
          condition: inspection.inspectedCondition,
          updatedAt: new Date(),
        })
        .where(eq(assets.id, asset.id));

      // 4. Log RETURNED in audit history
      await tx.insert(assetHistory).values({
        assetId: asset.id,
        actorId: currentUser.id,
        eventType: "RETURNED",
        description: `Return RET-${returnId} completed. Condition: [${inspection.inspectedCondition}]. Routed to: [${inspection.outcome}]. Notes: "${inspection.inspectionNotes || "None"}"`,
        ...auditValues({
          ...previousAsset,
          returnStatus: returnRecord.status,
        }, {
          status: nextStatus,
          condition: inspection.inspectedCondition,
          returnStatus: completedReturn.status,
        }),
      });

      if (inspection.outcome === "DAMAGE" && !(await findOpenDamageReport(tx, asset.id))) {
        const [report] = await tx.insert(damageReports).values({
          assetId: asset.id,
          reportedBy: currentUser.id,
          reportType: "DAMAGE",
          maintenanceType: "CORRECTIVE",
          description: inspection.inspectionNotes || `Damage assessment requested during return RET-${returnId}.`,
          incidentDate: todayDate(now),
        }).returning({ id: damageReports.id });
        if (!report) throw new AppError("Failed to create a damage report for this return", 500);
        await tx.insert(assetHistory).values({
          assetId: asset.id, actorId: currentUser.id, eventType: "DAMAGED",
          description: `Damage report #${report.id} opened during return RET-${returnId}.`,
          ...auditValues({}, { damageReportStatus: "PENDING" }),
        });
      }

      // 5. In-app notification to the returning employee
      await tx.insert(notifications).values({
        userId: assignment.assignedTo.id,
        title: "Asset Return Completed",
        message: `Your return of asset [${asset.assetTag} - ${asset.model.manufacturer} ${asset.model.modelName}] has been completed. Graded as [${inspection.inspectedCondition}].`,
        notificationType: "RETURN",
      });

      return completedReturn;
    });

    // Real-time notification to the returning employee
    socketService.emitToUser(assignment.assignedTo.id, "return_completed", {
      returnId,
      assetTag: asset.assetTag,
      inspectedCondition: inspection.inspectedCondition,
      outcome: inspection.outcome,
    });

    return result;
  }

  // ==========================================
  // LIST RETURNS (SCOPED BY DATA_SCOPE)
  // ==========================================

  async listReturns(
    query: ListReturnsQuery,
    currentUser: AuthUser,
    dataScope: DataScope = "OWN"
  ) {
    const page = query.page;
    const limit = query.limit;
    const offset = (page - 1) * limit;

    const conditions = [];

    // 1. Data Scope
    if (dataScope === "OWN") {
      conditions.push(eq(assetReturns.initiatedBy, currentUser.id));
    } else if (dataScope === "TEAM") {
      if (!currentUser.departmentId) {
        conditions.push(eq(assetReturns.initiatedBy, currentUser.id));
      } else {
        const teamUsers = await db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.departmentId, currentUser.departmentId));
        const teamUserIds = teamUsers.map((u) => u.id);
        if (teamUserIds.length === 0) {
          return { returns: [], meta: { page, limit, total: 0, totalPages: 0 } };
        }
        conditions.push(inArray(assetReturns.initiatedBy, teamUserIds));
      }
    }

    // 2. Query Filters
    if (query.status) {
      conditions.push(eq(assetReturns.status, query.status));
    }
    if (query.assignmentId) {
      conditions.push(eq(assetReturns.assignmentId, query.assignmentId));
    }
    if (query.assetId) {
      const matchingAssignments = db.select({ id: assetAssignments.id })
        .from(assetAssignments).where(eq(assetAssignments.assetId, query.assetId));
      conditions.push(inArray(assetReturns.assignmentId, matchingAssignments));
    }
    if (query.initiatedBy) {
      conditions.push(eq(assetReturns.initiatedBy, query.initiatedBy));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Total Count
    const [totalRecord] = await db
      .select({ count: count() })
      .from(assetReturns)
      .where(whereClause);

    const total = Number(totalRecord?.count || 0);

    // Fetch Records
    const records = await db.query.assetReturns.findMany({
      where: whereClause,
      with: {
        assignment: {
          with: {
            asset: {
              with: {
                model: true,
                location: true,
              },
            },
            assignedTo: {
              columns: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
              with: { department: { columns: { id: true, name: true } } },
            },
          },
        },
        initiatedBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        inspectedBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      limit,
      offset,
      orderBy: [desc(assetReturns.createdAt)],
    });

    const formatted = records.map((r) => ({
      id: r.id,
      assignmentId: r.assignmentId,
      assetId: r.assignment.assetId,
      assetTag: r.assignment.asset.assetTag,
      modelName: `${r.assignment.asset.model.manufacturer} ${r.assignment.asset.model.modelName}`,
      locationName: r.assignment.asset.location.name,
      custodian: r.assignment.assignedTo,
      initiatedBy: r.initiatedBy,
      reason: r.reason,
      status: r.status,
      expectedReturnDate: r.expectedReturnDate,
      receivedAt: r.receivedAt,
      inspectedBy: r.inspectedBy,
      inspectedCondition: r.inspectedCondition,
      inspectionNotes: r.inspectionNotes,
      createdAt: r.createdAt,
    }));

    return {
      returns: formatted,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ==========================================
  // GET RETURN BY ID
  // ==========================================

  async getReturnById(id: number, currentUser: AuthUser) {
    const returnRecord = await db.query.assetReturns.findFirst({
      where: eq(assetReturns.id, id),
      with: {
        assignment: {
          with: {
            asset: {
              with: {
                model: true,
                location: true,
              },
            },
            assignedTo: { columns: personColumns },
          },
        },
        initiatedBy: { columns: personColumns },
        receivedBy: { columns: personColumns },
        inspectedBy: { columns: personColumns },
      },
    });

    if (!returnRecord) {
      throw new AppError("Return record not found", 404);
    }

    const isOwner = returnRecord.initiatedBy.id === currentUser.id;
    const isPrivileged =
      currentUser.roles.includes("ADMIN") ||
      currentUser.roles.includes("ASSET_MANAGER") ||
      currentUser.roles.includes("MANAGER");

    if (!isOwner && !isPrivileged) {
      throw new AppError("You are not authorized to view this return record", 403);
    }

    return returnRecord;
  }
}

export const returnsService = new ReturnsService();
