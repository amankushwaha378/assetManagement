import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { getPermissionScope } from "@/common/middlewares/rbac.middleware";
import { db } from "@/db";
import { auditValues } from "@/modules/audit/audit-values";
import {
  maintenanceTasks,
  damageReports,
  assets,
  assetHistory,
  assetAssignments,
  users,
} from "@/db/schema";
import {
  CreateMaintenanceTaskInput,
  UpdateMaintenanceTaskInput,
  ListMaintenanceTasksQuery,
} from "./maintenance.schema";
import { AuthUser, DataScope, AppError } from "@/common/types";
import { socketService } from "@/common/services/socket.service";

function canExecuteTask(user: AuthUser, task: { technicianId: number | null }) {
  const scope = getPermissionScope(user, "maintenance.tasks.execute");
  return (
    scope === "ALL" || (scope === "ASSIGNED" && task.technicianId === user.id)
  );
}

function changesTaskExecution(input: UpdateMaintenanceTaskInput) {
  return (
    (input.status !== undefined && input.status !== "CANCELLED") ||
    input.cost !== undefined ||
    input.completionNotes !== undefined ||
    input.resultingCondition !== undefined
  );
}

export class MaintenanceService {
  // ==========================================
  // CREATE MAINTENANCE TASK (ADMIN & ASSET MANAGER)
  // ==========================================

  async createMaintenanceTask(
    input: CreateMaintenanceTaskInput,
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

    if (asset.status === "RETIRED" || asset.status === "LOST") {
      throw new AppError(
        "Cannot schedule maintenance for a retired or lost asset",
        400,
      );
    }

    if (input.technicianId) {
      const technician = await db.query.users.findFirst({
        where: eq(users.id, input.technicianId),
      });
      if (!technician) {
        throw new AppError("Assigned technician not found", 404);
      }
    }

    if (input.damageReportId) {
      const damageReport = await db.query.damageReports.findFirst({
        where: eq(damageReports.id, input.damageReportId),
      });
      if (!damageReport) {
        throw new AppError("Linked damage report not found", 404);
      }
      if (
        damageReport.assetId !== input.assetId ||
        damageReport.reportType !== "DAMAGE"
      ) {
        throw new AppError("Select a damage report for this asset.", 400);
      }
    }

    const [newTask] = await db.transaction(async (tx) => {
      const [previousAsset] = await tx
        .select({ status: assets.status })
        .from(assets)
        .where(eq(assets.id, input.assetId))
        .for("no key update");
      if (!previousAsset) throw new AppError("Asset not found", 404);
      if (
        previousAsset.status === "RETIRED" ||
        previousAsset.status === "LOST"
      ) {
        throw new AppError(
          "Cannot schedule maintenance for a retired or lost asset",
          400,
        );
      }
      // 1. Insert task
      const [task] = await tx
        .insert(maintenanceTasks)
        .values({
          assetId: input.assetId,
          damageReportId: input.damageReportId || null,
          technicianId: input.technicianId || null,
          assignedBy: currentUser.id,
          maintenanceType: input.maintenanceType,
          description: input.description,
          status: "PENDING",
          cost: input.cost !== undefined ? String(input.cost) : "0.00",
        })
        .returning();

      // 2. Asset enters UNDER_REPAIR status
      await tx
        .update(assets)
        .set({
          status: "UNDER_REPAIR",
          updatedAt: new Date(),
        })
        .where(eq(assets.id, input.assetId));

      // 3. Log event in asset history
      await tx.insert(assetHistory).values({
        assetId: input.assetId,
        actorId: currentUser.id,
        eventType: "STATUS_CHANGED",
        description: `Maintenance task #${task?.id ?? ""} (${input.maintenanceType}) scheduled by ${currentUser.firstName} ${currentUser.lastName}: "${input.description}". Asset status set to UNDER_REPAIR.`,
        ...auditValues(previousAsset, {
          status: "UNDER_REPAIR",
          maintenanceStatus: "PENDING",
        }),
      });

      return [task];
    });

    if (!newTask) {
      throw new AppError("Failed to create maintenance task", 500);
    }

    // Real-time notification
    if (input.technicianId) {
      socketService.emitToUser(input.technicianId, "task_assigned", {
        taskId: newTask.id,
        assetId: asset.id,
        assetTag: asset.assetTag,
        modelName: `${asset.model.manufacturer} ${asset.model.modelName}`,
        maintenanceType: input.maintenanceType,
        description: input.description,
      });
    }

    socketService.emitToRole("ASSET_MANAGER", "maintenance_scheduled", {
      taskId: newTask.id,
      assetTag: asset.assetTag,
      modelName: `${asset.model.manufacturer} ${asset.model.modelName}`,
      maintenanceType: input.maintenanceType,
    });

    return newTask;
  }

  // ==========================================
  // LIST MAINTENANCE TASKS (SCOPED)
  // ==========================================

  async listMaintenanceTasks(
    query: ListMaintenanceTasksQuery,
    currentUser: AuthUser,
    dataScope: DataScope,
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [];

    // Scopes: Technicians view assigned tasks; Employees view tasks on their assigned assets
    if (
      currentUser.roles.includes("TECHNICIAN") &&
      !currentUser.roles.includes("ADMIN") &&
      !currentUser.roles.includes("ASSET_MANAGER")
    ) {
      conditions.push(eq(maintenanceTasks.technicianId, currentUser.id));
    } else if (dataScope === "OWN") {
      // Find asset IDs assigned to this employee
      const userAssignments = await db.query.assetAssignments.findMany({
        where: and(
          eq(assetAssignments.assignedTo, currentUser.id),
          sql`${assetAssignments.returnedAt} IS NULL`,
        ),
        columns: { assetId: true },
      });
      const assetIds = userAssignments.map((a) => a.assetId);
      if (assetIds.length > 0) {
        conditions.push(inArray(maintenanceTasks.assetId, assetIds));
      } else {
        conditions.push(eq(maintenanceTasks.assetId, -1)); // Return empty
      }
    }

    // Filter by status
    if (query.status) {
      conditions.push(eq(maintenanceTasks.status, query.status));
    }

    // Filter by maintenanceType
    if (query.maintenanceType) {
      conditions.push(
        eq(maintenanceTasks.maintenanceType, query.maintenanceType),
      );
    }

    // Filter by technicianId
    if (query.technicianId) {
      conditions.push(eq(maintenanceTasks.technicianId, query.technicianId));
    }

    // Filter by assetId
    if (query.assetId) {
      conditions.push(eq(maintenanceTasks.assetId, query.assetId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [tasks, totalCountResult] = await Promise.all([
      db.query.maintenanceTasks.findMany({
        where: whereClause,
        limit,
        offset,
        orderBy: [desc(maintenanceTasks.createdAt)],
        with: {
          asset: {
            with: {
              model: true,
              location: true,
            },
          },
          technician: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          assignedBy: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          damageReport: true,
        },
      }),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(maintenanceTasks)
        .where(whereClause),
    ]);

    const total = totalCountResult[0]?.count ?? 0;
    const totalPages = Math.ceil(total / limit);

    return {
      tasks: tasks.map((task) => ({
        ...task,
        canExecute: canExecuteTask(currentUser, task),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  // ==========================================
  // GET MAINTENANCE TASK BY ID
  // ==========================================

  async getMaintenanceTaskById(id: number, currentUser: AuthUser) {
    const task = await db.query.maintenanceTasks.findFirst({
      where: eq(maintenanceTasks.id, id),
      with: {
        asset: {
          with: {
            model: true,
            location: true,
          },
        },
        technician: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        assignedBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        damageReport: true,
      },
    });

    if (!task) {
      throw new AppError("Maintenance task not found", 404);
    }

    const isAdminOrAM =
      currentUser.roles.includes("ADMIN") ||
      currentUser.roles.includes("ASSET_MANAGER");

    if (!isAdminOrAM) {
      const canView = currentUser.roles.includes("TECHNICIAN")
        ? task.technicianId === currentUser.id
        : Boolean(
            await db.query.assetAssignments.findFirst({
              columns: { id: true },
              where: and(
                eq(assetAssignments.assetId, task.assetId),
                eq(assetAssignments.assignedTo, currentUser.id),
                sql`${assetAssignments.returnedAt} IS NULL`,
              ),
            }),
          );
      if (!canView)
        throw new AppError("You do not have permission to view this task", 403);
    }

    return { ...task, canExecute: canExecuteTask(currentUser, task) };
  }

  // ==========================================
  // UPDATE MAINTENANCE TASK
  // ==========================================

  async updateMaintenanceTask(
    id: number,
    input: UpdateMaintenanceTaskInput,
    currentUser: AuthUser,
  ) {
    const isAdminOrAM =
      currentUser.roles.includes("ADMIN") ||
      currentUser.roles.includes("ASSET_MANAGER");

    const { task, updatedTask } = await db.transaction(async (tx) => {
      const reference = await tx.query.maintenanceTasks.findFirst({
        where: eq(maintenanceTasks.id, id),
        columns: { assetId: true },
      });
      if (!reference) throw new AppError("Maintenance task not found", 404);
      const [previousAsset] = await tx
        .select({ status: assets.status, condition: assets.condition })
        .from(assets)
        .where(eq(assets.id, reference.assetId))
        .for("no key update");
      if (!previousAsset) throw new AppError("Asset not found", 404);
      // Scope is checked against the stored assignee while holding the same lock as the update.
      const [task] = await tx
        .select()
        .from(maintenanceTasks)
        .where(eq(maintenanceTasks.id, id))
        .for("update");
      if (!task) throw new AppError("Maintenance task not found", 404);

      if (changesTaskExecution(input) && !canExecuteTask(currentUser, task)) {
        throw new AppError(
          "You do not have permission to execute this maintenance task",
          403,
        );
      }
      if (!isAdminOrAM && task.technicianId !== currentUser.id) {
        throw new AppError(
          "Only the assigned technician or an Asset Manager can update this task",
          403,
        );
      }
      if (!isAdminOrAM && input.technicianId !== undefined) {
        throw new AppError("Only an Asset Manager can reassign this task", 403);
      }
      if (task.status === "COMPLETED" || task.status === "CANCELLED") {
        throw new AppError(
          `Cannot modify a task that is already ${task.status}`,
          400,
        );
      }
      if (previousAsset.status === "LOST" && input.status !== "CANCELLED") {
        throw new AppError(
          "Maintenance is paused while this asset is marked lost",
          409,
        );
      }

      const updates: Partial<typeof maintenanceTasks.$inferInsert> = {};

      if (input.technicianId !== undefined)
        updates.technicianId = input.technicianId;
      if (input.cost !== undefined) updates.cost = String(input.cost);
      if (input.completionNotes !== undefined)
        updates.completionNotes = input.completionNotes;

      if (input.status) {
        updates.status = input.status;

        if (input.status === "IN_PROGRESS" && !task.startedAt) {
          updates.startedAt = new Date();
        }

        if (input.status === "COMPLETED") {
          updates.completedAt = new Date();

          // Check if asset currently has an active assignment
          const activeAssignment = await tx.query.assetAssignments.findFirst({
            where: and(
              eq(assetAssignments.assetId, task.assetId),
              sql`${assetAssignments.returnedAt} IS NULL`,
            ),
          });

          const restoredStatus = activeAssignment ? "ASSIGNED" : "AVAILABLE";
          const resultingCondition = input.resultingCondition || "GOOD";

          // Update asset status and condition
          await tx
            .update(assets)
            .set({
              status: restoredStatus,
              condition: resultingCondition,
              updatedAt: new Date(),
            })
            .where(eq(assets.id, task.assetId));

          // If linked to a damage report, mark it resolved
          if (task.damageReportId) {
            const repairSummary = `Resolved via Maintenance Task #${task.id}. Notes: ${input.completionNotes || task.completionNotes || "Repairs finished."}`;
            await tx
              .update(damageReports)
              .set({
                status: "RESOLVED",
                resolution: sql`coalesce(${damageReports.resolution}, ${repairSummary})`,
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(damageReports.id, task.damageReportId),
                  eq(damageReports.reportType, "DAMAGE"),
                ),
              );
          }

          // Log REPAIRED event in history
          await tx.insert(assetHistory).values({
            assetId: task.assetId,
            actorId: currentUser.id,
            eventType: "REPAIRED",
            description: `Maintenance task #${task.id} COMPLETED by ${currentUser.firstName} ${currentUser.lastName}. Cost: $${input.cost ?? task.cost}. Condition set to: ${resultingCondition}. Status restored to: ${restoredStatus}. Notes: "${input.completionNotes || "Repairs completed successfully"}"`,
            ...auditValues(
              { ...previousAsset, maintenanceStatus: task.status },
              {
                status: restoredStatus,
                condition: resultingCondition,
                maintenanceStatus: "COMPLETED",
              },
            ),
          });
        } else if (input.status === "CANCELLED") {
          // Restore asset status
          const activeAssignment = await tx.query.assetAssignments.findFirst({
            where: and(
              eq(assetAssignments.assetId, task.assetId),
              sql`${assetAssignments.returnedAt} IS NULL`,
            ),
          });

          const restoredStatus =
            previousAsset.status === "LOST"
              ? "LOST"
              : activeAssignment
                ? "ASSIGNED"
                : "AVAILABLE";
          if (previousAsset.status !== "LOST") {
            await tx
              .update(assets)
              .set({ status: restoredStatus, updatedAt: new Date() })
              .where(eq(assets.id, task.assetId));
          }

          await tx.insert(assetHistory).values({
            assetId: task.assetId,
            actorId: currentUser.id,
            eventType: "STATUS_CHANGED",
            description: `Maintenance task #${task.id} was cancelled by ${currentUser.firstName} ${currentUser.lastName}. Asset status: ${restoredStatus}.`,
            ...auditValues(
              { ...previousAsset, maintenanceStatus: task.status },
              {
                status: restoredStatus,
                maintenanceStatus: "CANCELLED",
              },
            ),
          });
        }
      }

      const [updatedTask] = await tx
        .update(maintenanceTasks)
        .set(updates)
        .where(eq(maintenanceTasks.id, id))
        .returning();

      if (
        updatedTask &&
        input.status !== "COMPLETED" &&
        input.status !== "CANCELLED"
      ) {
        const changes = auditValues(
          {
            maintenanceStatus: task.status,
            technicianId: task.technicianId,
            cost: task.cost,
            completionNotes: task.completionNotes,
          },
          {
            maintenanceStatus: updatedTask.status,
            technicianId: updatedTask.technicianId,
            cost: updatedTask.cost,
            completionNotes: updatedTask.completionNotes,
          },
        );
        if (changes)
          await tx.insert(assetHistory).values({
            assetId: task.assetId,
            actorId: currentUser.id,
            eventType: "STATUS_CHANGED",
            description: `Maintenance task #${task.id} updated.`,
            ...changes,
          });
      }

      return { task, updatedTask };
    });

    // Notify manager & assigned user
    socketService.emitToRole("ASSET_MANAGER", "maintenance_updated", {
      taskId: task.id,
      assetId: task.assetId,
      status: input.status || task.status,
      updatedBy: `${currentUser.firstName} ${currentUser.lastName}`,
    });

    return updatedTask;
  }
}

export const maintenanceService = new MaintenanceService();
