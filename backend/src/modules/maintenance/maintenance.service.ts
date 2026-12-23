import { eq, and, desc, isNull, sql, inArray } from "drizzle-orm";
import { db } from "@/db";
import { auditValues } from "@/modules/audit/audit-values";
import {
  activeMaintenanceTasks,
  requiresRepair,
} from "@/modules/assets/asset-lifecycle";
import { findOpenDamageReport } from "@/modules/damage/open-report";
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

export function maintenanceExecutionScope(
  roles: readonly string[],
): "ALL" | "ASSIGNED" | undefined {
  if (roles.includes("ADMIN")) return "ALL";
  if (roles.includes("TECHNICIAN")) return "ASSIGNED";
}

function canExecuteTask(user: AuthUser, task: { technicianId: number | null }) {
  const scope = maintenanceExecutionScope(user.roles);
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
      const [existingTask] = await activeMaintenanceTasks(
        tx,
        input.assetId,
      ).limit(1);
      if (existingTask) {
        throw new AppError(
          `This asset already has an open maintenance task (MNT-${existingTask.id}).`,
          409,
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
        orderBy: [desc(maintenanceTasks.createdAt), desc(maintenanceTasks.id)],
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
      if (
        previousAsset.status === "RETIRED" &&
        input.status !== "COMPLETED" &&
        input.status !== "CANCELLED"
      ) {
        throw new AppError(
          "Only existing task closure is allowed for a retired asset.",
          409,
        );
      }

      const updates: Partial<typeof maintenanceTasks.$inferInsert> = {};

      if (input.technicianId !== undefined)
        updates.technicianId = input.technicianId;
      if (input.cost !== undefined) updates.cost = String(input.cost);
      if (input.completionNotes !== undefined)
        updates.completionNotes = input.completionNotes;

      const completed = input.status === "COMPLETED";
      const closingTask = completed || input.status === "CANCELLED";
      if (
        completed &&
        previousAsset.status !== "RETIRED" &&
        task.maintenanceType === "CORRECTIVE" &&
        input.resultingCondition === undefined
      ) {
        throw new AppError(
          "Record the resulting condition before closing a corrective repair.",
          409,
        );
      }
      if (input.status) updates.status = input.status;
      if (input.status === "IN_PROGRESS" && !task.startedAt)
        updates.startedAt = new Date();
      if (completed) updates.completedAt = new Date();

      const [updatedTask] = await tx
        .update(maintenanceTasks)
        .set(updates)
        .where(eq(maintenanceTasks.id, id))
        .returning();
      if (!updatedTask) throw new AppError("Maintenance task not found", 404);

      if (closingTask) {
        const terminalAsset =
          previousAsset.status === "LOST" || previousAsset.status === "RETIRED";
        const resultingCondition =
          completed && !terminalAsset
            ? (input.resultingCondition ?? previousAsset.condition)
            : previousAsset.condition;
        const repairVerified =
          completed &&
          !terminalAsset &&
          input.resultingCondition !== undefined &&
          !requiresRepair(resultingCondition);

        if (repairVerified && task.damageReportId) {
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
                inArray(damageReports.status, [
                  "PENDING",
                  "UNDER_REVIEW",
                  "RESOLVED",
                ]),
              ),
            );
        }

        let restoredStatus = previousAsset.status;
        if (!terminalAsset) {
          const activeAssignment = await tx.query.assetAssignments.findFirst({
            columns: { id: true },
            where: and(
              eq(assetAssignments.assetId, task.assetId),
              isNull(assetAssignments.returnedAt),
            ),
          });
          const needsRepair =
            (!completed && task.maintenanceType === "CORRECTIVE") ||
            requiresRepair(resultingCondition) ||
            (await activeMaintenanceTasks(tx, task.assetId).limit(1)).length >
              0 ||
            Boolean(await findOpenDamageReport(tx, task.assetId));
          restoredStatus = needsRepair
            ? "UNDER_REPAIR"
            : activeAssignment
              ? "ASSIGNED"
              : "AVAILABLE";
          await tx
            .update(assets)
            .set({
              status: restoredStatus,
              condition: resultingCondition,
              updatedAt: new Date(),
            })
            .where(eq(assets.id, task.assetId));
        }

        const description = completed
          ? `Maintenance task #${task.id} completed. Condition: ${resultingCondition}. Asset status: ${restoredStatus}. Notes: "${updatedTask.completionNotes ?? "None"}"`
          : `Maintenance task #${task.id} cancelled. Asset status: ${restoredStatus}.`;
        await tx.insert(assetHistory).values({
          assetId: task.assetId,
          actorId: currentUser.id,
          eventType: repairVerified ? "REPAIRED" : "STATUS_CHANGED",
          description,
          ...auditValues(
            {
              ...previousAsset,
              maintenanceStatus: task.status,
              cost: task.cost,
            },
            {
              status: restoredStatus,
              condition: resultingCondition,
              maintenanceStatus: updatedTask.status,
              cost: updatedTask.cost,
            },
          ),
        });
      } else {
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
