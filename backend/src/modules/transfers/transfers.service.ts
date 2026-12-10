import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditReference, auditValues } from "@/modules/audit/audit-values";
import {
  assetTransfers,
  assets,
  assetHistory,
  assetAssignments,
  locations,
  departments,
} from "@/db/schema";
import { CreateTransferInput, ListTransfersQuery } from "./transfers.schema";
import { AuthUser, AppError } from "@/common/types";
import { socketService } from "@/common/services/socket.service";

export class TransfersService {
  // ==========================================
  // CREATE / INITIATE ASSET TRANSFER
  // ==========================================

  async createTransfer(input: CreateTransferInput, currentUser: AuthUser) {
    const asset = await db.query.assets.findFirst({
      where: eq(assets.id, input.assetId),
      with: {
        model: true,
        location: true,
        department: true,
      },
    });

    if (!asset) {
      throw new AppError("Asset not found", 404);
    }

    if (asset.status === "RETIRED" || asset.status === "LOST") {
      throw new AppError(`Cannot transfer an asset with status: ${asset.status}`, 400);
    }

    // Architectural Rule: User custody assets must be returned before transfer
    const activeAssignment = await db.query.assetAssignments.findFirst({
      where: and(
        eq(assetAssignments.assetId, input.assetId),
        sql`${assetAssignments.returnedAt} IS NULL`
      ),
    });

    if (activeAssignment) {
      throw new AppError(
        "Assigned assets cannot be transferred directly between locations or departments. The asset must be returned and inspected into inventory first.",
        400
      );
    }

    if (
      asset.locationId === input.toLocationId &&
      asset.departmentId === input.toDepartmentId
    ) {
      throw new AppError(
        "Asset is already assigned to the target location and department",
        400
      );
    }

    // Validate target location and department
    const [targetLocation, targetDepartment] = await Promise.all([
      db.query.locations.findFirst({ where: eq(locations.id, input.toLocationId) }),
      db.query.departments.findFirst({ where: eq(departments.id, input.toDepartmentId) }),
    ]);

    if (!targetLocation) {
      throw new AppError("Target location not found", 404);
    }
    if (!targetDepartment) {
      throw new AppError("Target department not found", 404);
    }

    // asset.departmentId is nullable — guard before using in notNull FK column
    if (!asset.departmentId) {
      throw new AppError("Asset does not have an assigned department. Assign it to a department before transferring.", 400);
    }

    const isImmediate = input.immediateComplete !== false;

    // asset.departmentId is nullable in schema — guard it
    const fromDepartmentId = asset.departmentId ?? input.toDepartmentId;
    const fromDepartmentName = asset.department?.name ?? "Unknown Department";
    const [newTransfer] = await db.transaction(async (tx) => {
      const [current] = await tx.select().from(assets).where(eq(assets.id, input.assetId)).for("update");
      if (!current || current.status !== "AVAILABLE" || current.locationId !== asset.locationId || current.departmentId !== asset.departmentId) {
        throw new AppError("This asset is no longer available at the selected source.", 409);
      }
      const pending = await tx.query.assetTransfers.findFirst({
        where: and(eq(assetTransfers.assetId, input.assetId), eq(assetTransfers.status, "PENDING")),
        columns: { id: true },
      });
      if (pending) throw new AppError("This asset already has a pending inventory transfer.", 409);

      // 1. Insert transfer record
      const [transfer] = await tx
        .insert(assetTransfers)
        .values({
          assetId: input.assetId,
          fromDepartmentId,
          toDepartmentId: input.toDepartmentId,
          fromLocationId: asset.locationId,
          toLocationId: input.toLocationId,
          initiatedBy: currentUser.id,
          transferReason: input.transferReason,
          status: isImmediate ? "COMPLETED" : "PENDING",
          ...(isImmediate
            ? { receivedBy: currentUser.id, receivedAt: new Date() }
            : {}),
        })
        .returning();

      // 2. If immediate completion, update asset's location and department right away
      if (isImmediate) {
        await tx
          .update(assets)
          .set({
            locationId: input.toLocationId,
            departmentId: input.toDepartmentId,
            updatedAt: new Date(),
          })
          .where(eq(assets.id, input.assetId));

        // 3. Log TRANSFERRED event in audit history
        await tx.insert(assetHistory).values({
          assetId: input.assetId,
          actorId: currentUser.id,
          eventType: "TRANSFERRED",
          description: `Asset transferred from ${asset.location.name} (${fromDepartmentName}) to ${targetLocation.name} (${targetDepartment.name}) by ${currentUser.firstName} ${currentUser.lastName}. Reason: "${input.transferReason}"`,
          ...auditValues({ location: auditReference(asset.location), department: auditReference(asset.department) }, {
            location: auditReference(targetLocation), department: auditReference(targetDepartment), transferStatus: "COMPLETED",
          }),
        });
      } else {
        await tx.insert(assetHistory).values({
          assetId: input.assetId,
          actorId: currentUser.id,
          eventType: "STATUS_CHANGED",
          description: `Transfer #${transfer?.id ?? ""} initiated to ${targetLocation.name} (${targetDepartment.name}) by ${currentUser.firstName} ${currentUser.lastName}. Reason: "${input.transferReason}"`,
          ...auditValues({}, { transferStatus: "PENDING" }),
        });
      }

      return [transfer];
    });

    if (!newTransfer) {
      throw new AppError("Failed to initiate asset transfer", 500);
    }

    // Socket alert
    socketService.emitToRole("ASSET_MANAGER", "asset_transferred", {
      transferId: newTransfer.id,
      assetTag: asset.assetTag,
      modelName: `${asset.model.manufacturer} ${asset.model.modelName}`,
      fromLocation: asset.location.name,
      toLocation: targetLocation.name,
      status: newTransfer.status,
    });

    return newTransfer;
  }

  // ==========================================
  // LIST TRANSFERS (FILTERED & PAGINATED)
  // ==========================================

  async listTransfers(query: ListTransfersQuery) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [];

    if (query.status) {
      conditions.push(eq(assetTransfers.status, query.status));
    }
    if (query.assetId) {
      conditions.push(eq(assetTransfers.assetId, query.assetId));
    }
    if (query.fromDepartmentId) {
      conditions.push(eq(assetTransfers.fromDepartmentId, query.fromDepartmentId));
    }
    if (query.toDepartmentId) {
      conditions.push(eq(assetTransfers.toDepartmentId, query.toDepartmentId));
    }
    if (query.fromLocationId) {
      conditions.push(eq(assetTransfers.fromLocationId, query.fromLocationId));
    }
    if (query.toLocationId) {
      conditions.push(eq(assetTransfers.toLocationId, query.toLocationId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [transfers, totalCountResult] = await Promise.all([
      db.query.assetTransfers.findMany({
        where: whereClause,
        limit,
        offset,
        orderBy: [desc(assetTransfers.createdAt)],
        with: {
          asset: {
            with: {
              model: true,
            },
          },
          fromLocation: true,
          toLocation: true,
          fromDepartment: true,
          toDepartment: true,
          initiatedBy: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          receivedBy: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      }),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(assetTransfers)
        .where(whereClause),
    ]);

    const total = totalCountResult[0]?.count ?? 0;
    const totalPages = Math.ceil(total / limit);

    return {
      transfers,
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  // ==========================================
  // GET TRANSFER BY ID
  // ==========================================

  async getTransferById(id: number) {
    const transfer = await db.query.assetTransfers.findFirst({
      where: eq(assetTransfers.id, id),
      with: {
        asset: {
          with: {
            model: true,
          },
        },
        fromLocation: true,
        toLocation: true,
        fromDepartment: true,
        toDepartment: true,
        initiatedBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        receivedBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!transfer) {
      throw new AppError("Asset transfer not found", 404);
    }

    return transfer;
  }

  // ==========================================
  // COMPLETE PENDING TRANSFER
  // ==========================================

  async completeTransfer(id: number, currentUser: AuthUser) {
    const transfer = await db.query.assetTransfers.findFirst({
      where: eq(assetTransfers.id, id),
      with: {
        asset: true,
        fromLocation: true,
        fromDepartment: true,
        toLocation: true,
        toDepartment: true,
      },
    });

    if (!transfer) {
      throw new AppError("Asset transfer not found", 404);
    }

    if (transfer.status !== "PENDING") {
      throw new AppError(`Cannot complete a transfer with status: ${transfer.status}`, 400);
    }

    const updated = await db.transaction(async (tx) => {
      const [current] = await tx.select().from(assets).where(eq(assets.id, transfer.assetId)).for("update");
      const activeCustody = await tx.query.assetAssignments.findFirst({
        where: and(eq(assetAssignments.assetId, transfer.assetId), sql`${assetAssignments.returnedAt} IS NULL`),
        columns: { id: true },
      });
      if (!current || activeCustody || !["AVAILABLE", "RESERVED"].includes(current.status) ||
          current.locationId !== transfer.fromLocationId || current.departmentId !== transfer.fromDepartmentId) {
        throw new AppError("The asset is no longer unassigned pool stock at the transfer source.", 409);
      }
      // 1. Mark transfer completed
      const [completedRecord] = await tx
        .update(assetTransfers)
        .set({
          status: "COMPLETED",
          receivedBy: currentUser.id,
          receivedAt: new Date(),
        })
        .where(and(eq(assetTransfers.id, id), eq(assetTransfers.status, "PENDING")))
        .returning();
      if (!completedRecord) throw new AppError("This transfer has already been processed.", 409);

      // 2. Update asset location & department
      await tx
        .update(assets)
        .set({
          locationId: transfer.toLocationId,
          departmentId: transfer.toDepartmentId,
          updatedAt: new Date(),
        })
        .where(eq(assets.id, transfer.assetId));

      // 3. Log in asset audit history
      await tx.insert(assetHistory).values({
        assetId: transfer.assetId,
        actorId: currentUser.id,
        eventType: "TRANSFERRED",
        description: `Transfer #${transfer.id} COMPLETED. Asset received at ${transfer.toLocation.name} (${transfer.toDepartment.name}) by ${currentUser.firstName} ${currentUser.lastName}.`,
        ...auditValues({
          location: auditReference(transfer.fromLocation),
          department: auditReference(transfer.fromDepartment),
          transferStatus: transfer.status,
        }, {
          location: auditReference(transfer.toLocation),
          department: auditReference(transfer.toDepartment),
          transferStatus: completedRecord.status,
        }),
      });

      return completedRecord;
    });

    socketService.emitToRole("ASSET_MANAGER", "transfer_completed", {
      transferId: transfer.id,
      assetId: transfer.assetId,
      toLocation: transfer.toLocation.name,
      receivedBy: `${currentUser.firstName} ${currentUser.lastName}`,
    });

    return updated;
  }

  // ==========================================
  // CANCEL PENDING TRANSFER
  // ==========================================

  async cancelTransfer(id: number, currentUser: AuthUser) {
    const transfer = await db.query.assetTransfers.findFirst({
      where: eq(assetTransfers.id, id),
    });

    if (!transfer) {
      throw new AppError("Asset transfer not found", 404);
    }

    if (transfer.status !== "PENDING") {
      throw new AppError(`Cannot cancel a transfer with status: ${transfer.status}`, 400);
    }

    return db.transaction(async (tx) => {
      const [cancelled] = await tx.update(assetTransfers)
        .set({ status: "CANCELLED" })
        .where(and(eq(assetTransfers.id, id), eq(assetTransfers.status, "PENDING")))
        .returning();
      if (!cancelled) throw new AppError("This transfer has already been processed.", 409);

      await tx.insert(assetHistory).values({
        assetId: transfer.assetId,
        actorId: currentUser.id,
        eventType: "STATUS_CHANGED",
        description: `Transfer #${transfer.id} was CANCELLED by ${currentUser.firstName} ${currentUser.lastName}.`,
        ...auditValues({ transferStatus: transfer.status }, { transferStatus: cancelled.status }),
      });
      return cancelled;
    });
  }
}

export const transfersService = new TransfersService();
