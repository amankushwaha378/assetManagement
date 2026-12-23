import { db } from "@/db";
import {
  assetRequests,
  approvals,
  assetCategories,
  assetModels,
  users,
  departments,
  notifications,
  roles,
  userRoles,
} from "@/db/schema";
import {
  eq,
  and,
  desc,
  count,
  inArray,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { AppError } from "@/common/types";
import type { AuthUser, DataScope } from "@/common/types";
import { socketService } from "@/common/services/socket.service";
import type {
  CancelRequestInput,
  CreateRequestInput,
  ReviewRequestInput,
  ListRequestsQuery,
} from "./requests.schema";

export class RequestsService {
  private usersWithRoles(roleNames: string[]) {
    return db
      .select({ id: userRoles.userId })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(inArray(roles.name, roleNames));
  }

  private employeeRequesterIds() {
    return db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          inArray(users.id, this.usersWithRoles(["EMPLOYEE"])),
          notInArray(
            users.id,
            this.usersWithRoles(["ADMIN", "MANAGER", "ASSET_MANAGER"]),
          ),
        ),
      );
  }

  private managedDepartments(managerId: number) {
    return db
      .select({ id: departments.id })
      .from(departments)
      .where(eq(departments.managerId, managerId));
  }

  private async managesDepartment(
    managerId: number,
    departmentId: number | null,
  ) {
    if (departmentId === null) return false;
    const [department] = await db
      .select({ id: departments.id })
      .from(departments)
      .where(
        and(
          eq(departments.id, departmentId),
          eq(departments.managerId, managerId),
        ),
      );
    return Boolean(department);
  }
  // ==========================================
  // CREATE ASSET REQUEST (EMPLOYEE)
  // ==========================================

  async createRequest(input: CreateRequestInput, currentUser: AuthUser) {
    const category = await db.query.assetCategories.findFirst({
      where: eq(assetCategories.id, input.categoryId),
    });

    if (!category) {
      throw new AppError("Selected asset category does not exist", 400);
    }

    const modelId = input.modelId ?? null;

    if (modelId !== null) {
      const model = await db.query.assetModels.findFirst({
        where: eq(assetModels.id, modelId),
      });

      if (!model) {
        throw new AppError("Selected asset model does not exist", 400);
      }

      if (model.categoryId !== input.categoryId) {
        throw new AppError(
          "Selected model does not belong to the selected category",
          400,
        );
      }
    }

    const [newRequest] = await db.transaction(
      async (tx) => {
        // Serialize submissions by requester so simultaneous retries see the first insert.
        await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, currentUser.id))
          .for("no key update");

        const existingRequest = await tx.query.assetRequests.findFirst({
          columns: { id: true },
          where: and(
            eq(assetRequests.requestedBy, currentUser.id),
            eq(assetRequests.categoryId, input.categoryId),
            modelId === null
              ? isNull(assetRequests.modelId)
              : eq(assetRequests.modelId, modelId),
            inArray(assetRequests.status, ["PENDING", "APPROVED"]),
          ),
        });

        if (existingRequest) {
          throw new AppError(
            "You already have an open request for this asset.",
            409,
          );
        }

        return tx
          .insert(assetRequests)
          .values({
            requestedBy: currentUser.id,
            categoryId: input.categoryId,
            modelId,
            reason: input.reason,
            specifications: input.specifications,
            status: "PENDING",
          })
          .returning();
      },
      { isolationLevel: "read committed" },
    );

    if (!newRequest) {
      throw new AppError("Failed to submit asset request", 500);
    }

    // Refresh the queues for both reviewer roles.
    socketService.emitToRole("ADMIN", "new_asset_request", {});
    socketService.emitToRole("MANAGER", "new_asset_request", {});

    // 2. Confirmation to requester
    socketService.emitToUser(currentUser.id, "request_submitted", {
      requestId: newRequest.id,
      status: newRequest.status,
    });

    return newRequest;
  }

  // ==========================================
  // LIST REQUESTS (SCOPED BY DATA_SCOPE)
  // ==========================================

  async listRequests(
    query: ListRequestsQuery,
    currentUser: AuthUser,
    dataScope: DataScope = "OWN",
  ) {
    const page = query.page;
    const limit = query.limit;
    const offset = (page - 1) * limit;

    const conditions = [];

    // 1. Data Scope
    if (dataScope === "OWN") {
      conditions.push(eq(assetRequests.requestedBy, currentUser.id));
    } else if (dataScope === "TEAM") {
      const teamUsers = db
        .select({ id: users.id })
        .from(users)
        .where(
          inArray(users.departmentId, this.managedDepartments(currentUser.id)),
        );
      const team = inArray(assetRequests.requestedBy, teamUsers);
      if (query.reviewQueue) {
        conditions.push(
          team,
          ne(assetRequests.requestedBy, currentUser.id),
          inArray(assetRequests.requestedBy, this.employeeRequesterIds()),
        );
      } else {
        conditions.push(
          or(eq(assetRequests.requestedBy, currentUser.id), team),
        );
      }
    }

    // 2. Query Filters
    if (query.status) {
      conditions.push(eq(assetRequests.status, query.status));
    }
    if (query.categoryId) {
      conditions.push(eq(assetRequests.categoryId, query.categoryId));
    }
    if (query.modelId) {
      conditions.push(eq(assetRequests.modelId, query.modelId));
    }
    if (query.requestedBy) {
      conditions.push(eq(assetRequests.requestedBy, query.requestedBy));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Total Count
    const [totalRecord] = await db
      .select({ count: count() })
      .from(assetRequests)
      .where(whereClause);

    const total = Number(totalRecord?.count || 0);

    // Fetch Records with Requester, Category, Model, and Approvals
    const requestRecords = await db.query.assetRequests.findMany({
      where: whereClause,
      with: {
        requester: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            departmentId: true,
          },
          with: {
            department: {
              columns: {
                id: true,
                name: true,
              },
            },
          },
        },
        category: {
          columns: {
            id: true,
            name: true,
          },
        },
        model: {
          columns: {
            id: true,
            manufacturer: true,
            modelName: true,
          },
        },
        approvals: {
          with: {
            approver: {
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
      limit,
      offset,
      orderBy: [desc(assetRequests.createdAt), desc(assetRequests.id)],
    });

    return {
      requests: requestRecords,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ==========================================
  // GET REQUEST BY ID
  // ==========================================

  async getRequestById(id: number, currentUser: AuthUser) {
    const request = await db.query.assetRequests.findFirst({
      where: eq(assetRequests.id, id),
      with: {
        requester: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            departmentId: true,
          },
          with: {
            department: true,
          },
        },
        category: true,
        model: true,
        assignments: {
          columns: {
            id: true,
            assignedAt: true,
            receiptConfirmed: true,
            returnedAt: true,
          },
          orderBy: (assignments, { desc }) => [
            desc(assignments.assignedAt),
            desc(assignments.id),
          ],
          with: {
            asset: {
              columns: { id: true, assetTag: true, serialNumber: true },
              with: { location: { columns: { name: true } } },
            },
          },
        },
        approvals: {
          with: {
            approver: {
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

    if (!request) {
      throw new AppError("Asset request not found", 404);
    }

    const isOwner = request.requestedBy === currentUser.id;
    const isPrivileged =
      currentUser.roles.includes("ADMIN") ||
      currentUser.roles.includes("ASSET_MANAGER") ||
      (currentUser.roles.includes("MANAGER") &&
        (await this.managesDepartment(
          currentUser.id,
          request.requester.departmentId,
        )));

    if (!isOwner && !isPrivileged) {
      throw new AppError("You are not authorized to view this request", 403);
    }

    const departmentId = request.requester.departmentId;
    if (request.status !== "PENDING" || departmentId === null) {
      return { ...request, pendingApprover: null };
    }

    const [pendingApprover] = await db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(departments)
      .innerJoin(users, eq(departments.managerId, users.id))
      .where(
        and(
          eq(departments.id, departmentId),
          eq(users.isActive, true),
          ne(users.id, request.requestedBy),
          inArray(users.id, this.usersWithRoles(["MANAGER", "ADMIN"])),
          inArray(sql`${request.requestedBy}`, this.employeeRequesterIds()),
        ),
      );

    return { ...request, pendingApprover: pendingApprover ?? null };
  }

  // ==========================================
  // CANCEL REQUEST (REQUESTER OR ADMIN)
  // ==========================================

  async cancelRequest(
    id: number,
    input: CancelRequestInput,
    currentUser: AuthUser,
  ) {
    const request = await db.query.assetRequests.findFirst({
      where: eq(assetRequests.id, id),
    });

    if (!request) {
      throw new AppError("Asset request not found", 404);
    }

    if (
      request.requestedBy !== currentUser.id &&
      !currentUser.roles.includes("ADMIN")
    ) {
      throw new AppError("You can only cancel your own requests", 403);
    }

    if (request.status !== "PENDING") {
      throw new AppError(
        `Cannot cancel a request that is already [${request.status}]`,
        400,
      );
    }

    const [updated] = await db
      .update(assetRequests)
      .set({
        status: "CANCELLED",
        cancellationReason: input.reason,
        updatedAt: new Date(),
      })
      .where(and(eq(assetRequests.id, id), eq(assetRequests.status, "PENDING")))
      .returning();

    if (!updated) throw new AppError("This request is no longer pending", 409);
    return updated;
  }

  // ==========================================
  // REVIEW REQUEST (MANAGER / ADMIN APPROVAL)
  // ==========================================

  async reviewRequest(
    id: number,
    input: ReviewRequestInput,
    currentUser: AuthUser,
  ) {
    const request = await db.query.assetRequests.findFirst({
      where: eq(assetRequests.id, id),
      with: {
        requester: true,
        category: true,
        model: true,
      },
    });

    if (!request) {
      throw new AppError("Asset request not found", 404);
    }

    if (request.status !== "PENDING") {
      throw new AppError(
        `This request has already been processed with status [${request.status}]`,
        400,
      );
    }

    const isAdmin = currentUser.roles.includes("ADMIN");
    if (
      request.requestedBy === currentUser.id &&
      (!isAdmin || input.decision !== "APPROVED")
    ) {
      throw new AppError(
        input.decision === "APPROVED"
          ? "Only administrators can approve their own requests"
          : "Use Cancel to withdraw your own request",
        403,
      );
    }

    if (!isAdmin) {
      const [employee] = await db
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.id, request.requestedBy),
            inArray(users.id, this.employeeRequesterIds()),
            inArray(
              users.departmentId,
              this.managedDepartments(currentUser.id),
            ),
          ),
        );

      if (!currentUser.roles.includes("MANAGER") || !employee) {
        throw new AppError(
          "Managers can only review employee requests from departments they manage",
          403,
        );
      }
    }

    // 3. Execute Approval and Status change in a single transaction
    const result = await db.transaction(async (tx) => {
      const [updatedRequest] = await tx
        .update(assetRequests)
        .set({ status: input.decision, updatedAt: new Date() })
        .where(
          and(eq(assetRequests.id, id), eq(assetRequests.status, "PENDING")),
        )
        .returning();
      if (!updatedRequest)
        throw new AppError("This request is no longer pending", 409);

      const [approvalRecord] = await tx
        .insert(approvals)
        .values({
          requestId: id,
          approverId: currentUser.id,
          decision: input.decision,
          remarks: input.remarks || null,
        })
        .returning();

      const itemDisplay = request.model
        ? `${request.model.manufacturer} ${request.model.modelName}`
        : request.category.name;

      await tx.insert(notifications).values({
        userId: request.requestedBy,
        title: `Asset Request ${input.decision}`,
        message: `Your request for [${itemDisplay}] has been ${input.decision.toLowerCase()} by ${currentUser.firstName} ${currentUser.lastName}.${
          input.remarks ? ` Remarks: "${input.remarks}"` : ""
        }`,
        notificationType: "APPROVAL",
      });

      return { approval: approvalRecord, request: updatedRequest };
    });

    // 4. Real-time Socket.IO notifications
    socketService.emitToUser(request.requestedBy, "request_decision", {
      requestId: id,
      decision: input.decision,
      remarks: input.remarks,
      approverName: `${currentUser.firstName} ${currentUser.lastName}`,
    });

    if (input.decision === "APPROVED") {
      const event = {
        requestId: id,
        requestedBy: `${request.requester.firstName} ${request.requester.lastName}`,
        categoryName: request.category.name,
        modelName: request.model
          ? `${request.model.manufacturer} ${request.model.modelName}`
          : null,
      };
      socketService.emitToRole(
        "ADMIN",
        "request_approved_for_fulfillment",
        event,
      );
      socketService.emitToRole(
        "ASSET_MANAGER",
        "request_approved_for_fulfillment",
        event,
      );
    }

    return result;
  }
}

export const requestsService = new RequestsService();
