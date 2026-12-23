import { db } from "@/db";
import { managedDepartmentMembers } from "@/common/utils/managed-department-members";
import {
  findCustodyDamageReport,
  findOpenDamageReport,
  openDamageReportCondition,
} from "@/modules/damage/open-report";
import {
  assetAssignments,
  assignmentReceipts,
  assets,
  damageReports,
  assetRequests,
  assetTransfers,
  users,
  assetHistory,
  notifications,
  openReturnStatuses,
} from "@/db/schema";
import { eq, and, desc, count, inArray, isNull, or } from "drizzle-orm";
import { AppError } from "@/common/types";
import type { AuthUser } from "@/common/types";
import { socketService } from "@/common/services/socket.service";
import { createReceipt } from "./receipts.service";
import type {
  CreateAssignmentInput,
  ListAssignmentsQuery,
} from "./assignments.schema";

export class AssignmentsService {
  private readScope(user: AuthUser) {
    if (user.roles.includes("ADMIN") || user.roles.includes("ASSET_MANAGER"))
      return undefined;
    const own = eq(assetAssignments.assignedTo, user.id);
    if (!user.roles.includes("MANAGER")) return own;
    return or(
      own,
      inArray(assetAssignments.assignedTo, managedDepartmentMembers(user.id)),
    );
  }

  // ==========================================
  // ASSIGN ASSET (ASSET MANAGER & ADMIN)
  // ==========================================

  async createAssignment(input: CreateAssignmentInput, currentUser: AuthUser) {
    if (
      !currentUser.roles.includes("ADMIN") &&
      !currentUser.roles.includes("ASSET_MANAGER")
    ) {
      throw new AppError(
        "Only administrators and asset managers can assign assets",
        403,
      );
    }

    // 1. Validate physical asset
    const asset = await db.query.assets.findFirst({
      where: eq(assets.id, input.assetId),
      with: {
        model: {
          with: {
            category: true,
          },
        },
      },
    });

    if (!asset) {
      throw new AppError("Physical asset not found", 404);
    }

    if (asset.status !== "AVAILABLE") {
      throw new AppError(
        `Asset cannot be assigned because its current status is [${asset.status}]`,
        400,
      );
    }

    // 2. Validate assignee
    const assignee = await db.query.users.findFirst({
      where: eq(users.id, input.assignedTo),
    });

    if (!assignee || !assignee.isActive) {
      throw new AppError("Target assignee user not found or deactivated", 400);
    }

    // 3. Validate linked request if provided
    if (input.requestId) {
      const request = await db.query.assetRequests.findFirst({
        where: eq(assetRequests.id, input.requestId),
      });

      if (!request) {
        throw new AppError("Linked asset request not found", 404);
      }

      if (request.status !== "APPROVED") {
        throw new AppError(
          `Cannot fulfill a request that is not APPROVED (current status: [${request.status}])`,
          400,
        );
      }

      if (request.requestedBy !== input.assignedTo) {
        throw new AppError(
          "The assignee does not match the user who requested this asset",
          400,
        );
      }

      // Check category match
      if (asset.model.categoryId !== request.categoryId) {
        throw new AppError(
          "Selected asset does not match the category specified in the approved request",
          400,
        );
      }

      // Check model match if request specified one
      if (request.modelId && request.modelId !== asset.modelId) {
        throw new AppError(
          "Selected asset does not match the specific model requested by the employee",
          400,
        );
      }
    }

    // 4. Atomic transaction: create custody record, update asset status, fulfill request, log audit
    const newAssignment = await db.transaction(async (tx) => {
      const [claimed] = await tx
        .update(assets)
        .set({
          status: "ASSIGNED",
          departmentId: assignee.departmentId,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(assets.id, input.assetId),
            eq(assets.status, "AVAILABLE"),
            eq(assets.modelId, asset.modelId),
          ),
        )
        .returning({ id: assets.id });
      if (!claimed)
        throw new AppError(
          "The asset is no longer available for this assignment",
          409,
        );

      const pendingTransfer = await tx.query.assetTransfers.findFirst({
        where: and(
          eq(assetTransfers.assetId, input.assetId),
          eq(assetTransfers.status, "PENDING"),
        ),
        columns: { id: true },
      });
      if (pendingTransfer)
        throw new AppError(
          "Complete or cancel the pending transfer before assigning this asset",
          409,
        );

      // Insert custody record (protected by Partial Unique Index against race conditions!)
      const [assignment] = await tx
        .insert(assetAssignments)
        .values({
          assetId: input.assetId,
          requestId: input.requestId || null,
          assignedTo: input.assignedTo,
          assignedBy: currentUser.id,
          assignmentReason: input.assignmentReason || null,
          expectedReturnDate: input.expectedReturnDate || null,
          receiptConfirmed: false,
        })
        .returning();

      if (!assignment) {
        throw new AppError("Failed to create assignment record", 500);
      }

      // Mark request FULFILLED if linked
      if (input.requestId) {
        const [fulfilled] = await tx
          .update(assetRequests)
          .set({
            status: "FULFILLED",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(assetRequests.id, input.requestId),
              eq(assetRequests.status, "APPROVED"),
            ),
          )
          .returning({ id: assetRequests.id });
        if (!fulfilled)
          throw new AppError(
            "The request is no longer approved for fulfillment",
            409,
          );
      }

      // Write ASSIGNED event in audit history
      await tx.insert(assetHistory).values({
        assetId: input.assetId,
        actorId: currentUser.id,
        eventType: "ASSIGNED",
        description: `Asset [${asset.assetTag}] assigned to ${assignee.firstName} ${assignee.lastName}${
          input.requestId
            ? ` (Fulfilling Request #${input.requestId})`
            : " (Direct Allocation)"
        }`,
        oldValue: "AVAILABLE",
        newValue: "ASSIGNED",
      });

      // In-app notification for the employee
      await tx.insert(notifications).values({
        userId: input.assignedTo,
        title: "Asset Assigned to You",
        message: `Asset [${asset.assetTag} - ${asset.model.manufacturer} ${asset.model.modelName}] has been assigned to you by ${currentUser.firstName} ${currentUser.lastName}. Please review and sign your receipt in My Assets.`,
        notificationType: "ASSIGNMENT",
      });

      await createReceipt(tx, assignment.id, asset, assignee);
      return assignment;
    });

    // 5. Real-time push alert to the employee
    socketService.emitToUser(input.assignedTo, "asset_assigned", {
      assignmentId: newAssignment.id,
      assetTag: asset.assetTag,
      modelName: `${asset.model.manufacturer} ${asset.model.modelName}`,
      assignedBy: `${currentUser.firstName} ${currentUser.lastName}`,
    });

    return newAssignment;
  }

  // ==========================================
  // CONFIRM RECEIPT (EMPLOYEE)
  // ==========================================

  async confirmReceipt(assignmentId: number, currentUser: AuthUser) {
    const assignment = await db.query.assetAssignments.findFirst({
      where: eq(assetAssignments.id, assignmentId),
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
      throw new AppError(
        "Cannot confirm receipt for an asset that has already been returned",
        400,
      );
    }

    // Authorization: only assigned employee or Admin
    if (
      assignment.assignedTo !== currentUser.id &&
      !currentUser.roles.includes("ADMIN")
    ) {
      throw new AppError(
        "You can only confirm receipt for assets assigned to yourself",
        403,
      );
    }

    if (assignment.receiptConfirmed) {
      throw new AppError(
        "Receipt has already been confirmed for this asset",
        400,
      );
    }

    const [updated] = await db.transaction(async (tx) => {
      await tx
        .select({ id: assetAssignments.id })
        .from(assetAssignments)
        .where(eq(assetAssignments.id, assignmentId))
        .for("update");
      const signingReceipt = await tx.query.assignmentReceipts.findFirst({
        where: eq(assignmentReceipts.assignmentId, assignmentId),
        columns: { assignmentId: true },
      });
      if (signingReceipt)
        throw new AppError(
          "Review the asset use policy and sign the receipt to confirm this assignment",
          409,
        );
      const [res] = await tx
        .update(assetAssignments)
        .set({
          receiptConfirmed: true,
          receiptConfirmedAt: new Date(),
        })
        .where(
          and(
            eq(assetAssignments.id, assignmentId),
            eq(assetAssignments.receiptConfirmed, false),
            isNull(assetAssignments.returnedAt),
          ),
        )
        .returning();
      if (!res)
        throw new AppError(
          "This assignment is closed or its receipt has already been confirmed",
          409,
        );

      // Log receipt confirmation in audit history
      await tx.insert(assetHistory).values({
        assetId: assignment.assetId,
        actorId: currentUser.id,
        eventType: "STATUS_CHANGED",
        description: `Receipt confirmed by custodian ${currentUser.firstName} ${currentUser.lastName}`,
        oldValue: JSON.stringify({ receiptConfirmed: false }),
        newValue: JSON.stringify({ receiptConfirmed: true }),
      });

      return [res];
    });

    // Socket alert to Asset Managers
    socketService.emitToRole("ASSET_MANAGER", "receipt_confirmed", {
      assignmentId,
      assetTag: assignment.asset.assetTag,
      confirmedBy: `${currentUser.firstName} ${currentUser.lastName}`,
    });

    return updated;
  }

  // ==========================================
  // LIST ASSIGNMENTS (SCOPED BY DATA_SCOPE)
  // ==========================================

  async listAssignments(query: ListAssignmentsQuery, currentUser: AuthUser) {
    const page = query.page;
    const limit = query.limit;
    const offset = (page - 1) * limit;

    const conditions = [];

    const scope = this.readScope(currentUser);
    if (scope) conditions.push(scope);

    // 2. Query Filters
    if (query.assetId) {
      conditions.push(eq(assetAssignments.assetId, query.assetId));
    }
    if (query.assignedTo) {
      conditions.push(eq(assetAssignments.assignedTo, query.assignedTo));
    }
    if (query.activeOnly) {
      conditions.push(isNull(assetAssignments.returnedAt));
    }
    if (query.receiptConfirmed !== undefined) {
      conditions.push(
        eq(assetAssignments.receiptConfirmed, query.receiptConfirmed),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Total Count
    const [totalRecord] = await db
      .select({ count: count() })
      .from(assetAssignments)
      .where(whereClause);

    const total = Number(totalRecord?.count || 0);

    // Fetch Records
    const records = await db.query.assetAssignments.findMany({
      where: whereClause,
      with: {
        asset: {
          with: {
            model: {
              with: {
                category: true,
              },
            },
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
        assignedBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        returns: {
          columns: { id: true },
          where: (returns, { inArray }) =>
            inArray(returns.status, openReturnStatuses),
          limit: 1,
        },
      },
      limit,
      offset,
      orderBy: [desc(assetAssignments.assignedAt), desc(assetAssignments.id)],
    });

    const myActiveAssignments =
      query.assignedTo === currentUser.id
        ? records.filter(
            (record) =>
              !record.returnedAt &&
              !record.lossReportId &&
              record.asset.status !== "LOST",
          )
        : [];
    const unconfirmedIds = myActiveAssignments
      .filter((record) => !record.receiptConfirmed)
      .map((record) => record.id);
    const reportableAssetIds = myActiveAssignments
      .filter(
        (record) =>
          record.receiptConfirmed && record.asset.status !== "RETIRED",
      )
      .map((record) => record.assetId);
    const [receipts, openReports] = await Promise.all([
      unconfirmedIds.length
        ? db
            .select({ assignmentId: assignmentReceipts.assignmentId })
            .from(assignmentReceipts)
            .where(inArray(assignmentReceipts.assignmentId, unconfirmedIds))
        : [],
      reportableAssetIds.length
        ? db
            .selectDistinct({ assetId: damageReports.assetId })
            .from(damageReports)
            .where(
              and(
                inArray(damageReports.assetId, reportableAssetIds),
                openDamageReportCondition(db),
              ),
            )
        : [],
    ]);
    const assignmentsWithReceipts = new Set(
      receipts.map(({ assignmentId }) => assignmentId),
    );
    const assetsWithOpenReports = new Set(
      openReports.map(({ assetId }) => assetId),
    );

    const formatted = records.map((a) => ({
      id: a.id,
      assetId: a.assetId,
      requestId: a.requestId,
      assetTag: a.asset.assetTag,
      modelName: `${a.asset.model.manufacturer} ${a.asset.model.modelName}`,
      manufacturer: a.asset.model.manufacturer,
      model: a.asset.model.modelName,
      categoryName: a.asset.model.category.name,
      assetStatus: a.asset.status,
      assetCondition: a.asset.condition,
      locationName: a.asset.location.name,
      assignedTo: a.assignedTo,
      assignedBy: a.assignedBy,
      assignmentReason: a.assignmentReason,
      assignedAt: a.assignedAt,
      expectedReturnDate: a.expectedReturnDate,
      receiptConfirmed: a.receiptConfirmed,
      receiptConfirmedAt: a.receiptConfirmedAt,
      returnedAt: a.returnedAt,
      lossReportId: a.lossReportId,
      isCurrentlyActive: a.returnedAt === null,
      hasPendingReturn: a.returns.length > 0,
      ...(query.assignedTo === currentUser.id && {
        hasReceiptToSign: assignmentsWithReceipts.has(a.id),
        hasOpenDamageReport: assetsWithOpenReports.has(a.assetId),
      }),
    }));

    return {
      assignments: formatted,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ==========================================
  // GET ASSIGNMENT BY ID
  // ==========================================

  async getAssignmentById(id: number, currentUser: AuthUser) {
    const assignment = await db.query.assetAssignments.findFirst({
      where: and(eq(assetAssignments.id, id), this.readScope(currentUser)),
      with: {
        asset: {
          with: {
            model: {
              with: {
                category: true,
              },
            },
            location: true,
            maintenanceTasks: {
              columns: { id: true, status: true },
              where: (tasks, { inArray }) =>
                inArray(tasks.status, ["PENDING", "IN_PROGRESS"]),
              orderBy: (tasks, { desc }) => [
                desc(tasks.createdAt),
                desc(tasks.id),
              ],
            },
          },
        },
        assignedTo: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            departmentId: true,
          },
          with: { department: { columns: { id: true, name: true } } },
        },
        assignedBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        request: true,
        returns: true,
      },
    });

    if (!assignment) {
      throw new AppError("Assignment record not found", 404);
    }

    const isOwner = assignment.assignedTo.id === currentUser.id;
    const [signature, openReport] = await Promise.all([
      db.query.assignmentReceipts.findFirst({
        where: eq(assignmentReceipts.assignmentId, assignment.id),
        columns: { signedAt: true, signedName: true, policyVersion: true },
      }),
      assignment.returnedAt
        ? undefined
        : findOpenDamageReport(db, assignment.assetId),
    ]);
    const custodyIncident =
      isOwner && (!assignment.returnedAt || assignment.lossReportId !== null)
        ? await findCustodyDamageReport(
            { ...assignment, assignedTo: currentUser.id },
            openReport?.id,
          )
        : null;
    return {
      ...assignment,
      signature: signature ?? null,
      hasOpenDamageReport: Boolean(openReport),
      custodyIncident: custodyIncident ?? null,
    };
  }
}

export const assignmentsService = new AssignmentsService();
