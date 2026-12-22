import { eq, and, desc, sql, ilike, or, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  softwareLicenses,
  softwareAssignments,
  softwareLicenseKeyReveals,
  users,
} from "@/db/schema";
import {
  CreateLicenseInput,
  UpdateLicenseInput,
  AssignLicenseSeatInput,
  ListLicensesQuery,
} from "./licenses.schema";
import {
  encryptLicenseKey,
  decryptLicenseKey,
  generateKeyPreview,
} from "@/common/utils/crypto.util";
import { AuthUser, AppError } from "@/common/types";
import { socketService } from "@/common/services/socket.service";
import { todayDate } from "@/common/utils/calendar-date.util";

export class LicensesService {
  // ==========================================
  // CREATE SOFTWARE LICENSE (ADMIN & ASSET MANAGER)
  // ==========================================

  async createLicense(input: CreateLicenseInput, _currentUser: AuthUser) {
    const encryptedKey = encryptLicenseKey(input.licenseKey);
    const keyPreview = generateKeyPreview(input.licenseKey);

    const [license] = await db
      .insert(softwareLicenses)
      .values({
        name: input.name,
        vendor: input.vendor,
        encryptedLicenseKey: encryptedKey,
        licenseKeyPreview: keyPreview,
        totalSeats: input.totalSeats,
        seatsUsed: 0,
        purchaseDate: input.purchaseDate || null,
        expiryDate: input.expiryDate || null,
        cost: input.cost !== undefined ? String(input.cost) : null,
      })
      .returning({
        id: softwareLicenses.id,
        name: softwareLicenses.name,
        vendor: softwareLicenses.vendor,
        licenseKeyPreview: softwareLicenses.licenseKeyPreview,
        totalSeats: softwareLicenses.totalSeats,
        seatsUsed: softwareLicenses.seatsUsed,
        purchaseDate: softwareLicenses.purchaseDate,
        expiryDate: softwareLicenses.expiryDate,
        cost: softwareLicenses.cost,
        createdAt: softwareLicenses.createdAt,
      });

    if (!license) {
      throw new AppError("Failed to create software license", 500);
    }

    return {
      ...license,
      availableSeats: license.totalSeats - license.seatsUsed,
    };
  } // ==========================================
  // LIST SOFTWARE LICENSES (MASKED KEYS)
  // ==========================================

  async listLicenses(query: ListLicensesQuery) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [];

    if (query.search) {
      conditions.push(
        or(
          ilike(softwareLicenses.name, `%${query.search}%`),
          ilike(softwareLicenses.vendor, `%${query.search}%`),
        ),
      );
    }

    if (query.vendor) {
      conditions.push(ilike(softwareLicenses.vendor, `%${query.vendor}%`));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [licenses, totalCountResult] = await Promise.all([
      db.query.softwareLicenses.findMany({
        where: whereClause,
        limit,
        offset,
        orderBy: [desc(softwareLicenses.createdAt), desc(softwareLicenses.id)],
        columns: {
          encryptedLicenseKey: false, // Never return raw ciphertext
        },
      }),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(softwareLicenses)
        .where(whereClause),
    ]);

    const total = totalCountResult[0]?.count ?? 0;
    const totalPages = Math.ceil(total / limit);

    const items = licenses.map((l) => ({
      ...l,
      availableSeats: l.totalSeats - l.seatsUsed,
    }));

    return {
      licenses: items,
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  // ==========================================
  // GET LICENSE BY ID (WITH ACTIVE SEATS)
  // ==========================================

  async getLicenseById(
    id: number,
    {
      includeRevoked,
      canViewSeats,
    }: {
      includeRevoked?: boolean;
      canViewSeats: boolean;
    },
  ) {
    const license = await db.query.softwareLicenses.findFirst({
      where: eq(softwareLicenses.id, id),
      columns: {
        encryptedLicenseKey: false,
      },
      extras: canViewSeats
        ? (license) => ({
            hasRevokedSeats: sql<boolean>`exists (
          select 1 from ${softwareAssignments} as seat
          where seat.software_license_id = ${license.id} and seat.revoked_at is not null
        )`.as("has_revoked_seats"),
          })
        : undefined,
      with: {
        assignments: canViewSeats
          ? {
              where: includeRevoked
                ? undefined
                : isNull(softwareAssignments.revokedAt),
              orderBy: [
                desc(softwareAssignments.assignedAt),
                desc(softwareAssignments.id),
              ],
              with: {
                assignedTo: {
                  columns: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    departmentId: true,
                  },
                },
                assignedBy: {
                  columns: {
                    id: true,
                    firstName: true,
                    lastName: true,
                  },
                },
              },
            }
          : undefined,
      },
    });

    if (!license) {
      throw new AppError("Software license not found", 404);
    }

    return {
      ...license,
      assignments: license.assignments ?? [],
      availableSeats: license.totalSeats - license.seatsUsed,
    };
  } // ==========================================
  // REVEAL RAW LICENSE KEY (ADMIN / ASSET MANAGER)
  // ==========================================

  async revealLicenseKey(id: number, currentUser: AuthUser) {
    const license = await db.query.softwareLicenses.findFirst({
      where: eq(softwareLicenses.id, id),
      columns: {
        id: true,
        name: true,
        vendor: true,
        encryptedLicenseKey: true,
      },
    });

    if (!license) {
      throw new AppError("Software license not found", 404);
    }

    const plainTextKey = decryptLicenseKey(license.encryptedLicenseKey);
    await db
      .insert(softwareLicenseKeyReveals)
      .values({ softwareLicenseId: license.id, actorId: currentUser.id });

    return {
      licenseId: license.id,
      name: license.name,
      vendor: license.vendor,
      licenseKey: plainTextKey,
    };
  }

  // ==========================================
  // UPDATE LICENSE DETAILS
  // ==========================================

  async updateLicense(
    id: number,
    input: UpdateLicenseInput,
    _currentUser: AuthUser,
  ) {
    const license = await db.query.softwareLicenses.findFirst({
      where: eq(softwareLicenses.id, id),
    });

    if (!license) {
      throw new AppError("Software license not found", 404);
    }

    if (
      input.totalSeats !== undefined &&
      input.totalSeats < license.seatsUsed
    ) {
      throw new AppError(
        `Cannot reduce total seats to ${input.totalSeats}. Currently ${license.seatsUsed} seats are assigned to users.`,
        400,
      );
    }

    const updates: Record<string, any> = {};

    if (input.name) updates.name = input.name;
    if (input.vendor) updates.vendor = input.vendor;
    if (input.totalSeats !== undefined) updates.totalSeats = input.totalSeats;
    if (input.purchaseDate !== undefined)
      updates.purchaseDate = input.purchaseDate || null;
    if (input.expiryDate !== undefined)
      updates.expiryDate = input.expiryDate || null;
    if (input.cost !== undefined)
      updates.cost = input.cost !== null ? String(input.cost) : null;

    if (input.licenseKey) {
      updates.encryptedLicenseKey = encryptLicenseKey(input.licenseKey);
      updates.licenseKeyPreview = generateKeyPreview(input.licenseKey);
    }

    const [updated] = await db
      .update(softwareLicenses)
      .set(updates)
      .where(
        and(
          eq(softwareLicenses.id, id),
          input.totalSeats === undefined
            ? undefined
            : lte(softwareLicenses.seatsUsed, input.totalSeats),
        ),
      )
      .returning({
        id: softwareLicenses.id,
        name: softwareLicenses.name,
        vendor: softwareLicenses.vendor,
        licenseKeyPreview: softwareLicenses.licenseKeyPreview,
        totalSeats: softwareLicenses.totalSeats,
        seatsUsed: softwareLicenses.seatsUsed,
        purchaseDate: softwareLicenses.purchaseDate,
        expiryDate: softwareLicenses.expiryDate,
        cost: softwareLicenses.cost,
        createdAt: softwareLicenses.createdAt,
      });

    if (!updated) {
      throw new AppError(
        "License seats changed. Refresh the license and try again.",
        409,
      );
    }

    return {
      ...updated,
      availableSeats: updated.totalSeats - updated.seatsUsed,
    };
  }

  // ==========================================
  // ASSIGN LICENSE SEAT TO USER
  // ==========================================

  async assignSeat(
    licenseId: number,
    input: AssignLicenseSeatInput,
    currentUser: AuthUser,
  ) {
    const { newAssignment, license } = await db.transaction(async (tx) => {
      const [license] = await tx
        .select()
        .from(softwareLicenses)
        .where(eq(softwareLicenses.id, licenseId))
        .for("no key update");
      if (!license) throw new AppError("Software license not found", 404);
      if (license.expiryDate && license.expiryDate < todayDate()) {
        throw new AppError(
          `"${license.name}" has expired. Renew the license before assigning seats.`,
          409,
        );
      }

      const targetUser = await tx.query.users.findFirst({
        where: eq(users.id, input.userId),
      });
      if (!targetUser) throw new AppError("Target employee not found", 404);
      if (!targetUser.isActive) {
        throw new AppError(
          "Only active employees can receive a license seat",
          400,
        );
      }

      const activeAssignment = await tx.query.softwareAssignments.findFirst({
        where: and(
          eq(softwareAssignments.softwareLicenseId, licenseId),
          eq(softwareAssignments.assignedTo, input.userId),
          isNull(softwareAssignments.revokedAt),
        ),
      });
      if (activeAssignment) {
        throw new AppError(
          `User ${targetUser.firstName} ${targetUser.lastName} already has an active seat for this license`,
          400,
        );
      }
      if (license.seatsUsed >= license.totalSeats) {
        throw new AppError(
          `No available seats remain for "${license.name}"`,
          409,
        );
      }

      await tx
        .update(softwareLicenses)
        .set({ seatsUsed: sql`${softwareLicenses.seatsUsed} + 1` })
        .where(eq(softwareLicenses.id, licenseId));

      const [assignment] = await tx
        .insert(softwareAssignments)
        .values({
          softwareLicenseId: licenseId,
          assignedTo: input.userId,
          assignedBy: currentUser.id,
        })
        .onConflictDoNothing()
        .returning();
      if (!assignment)
        throw new AppError(
          "This employee already has an active seat for this license",
          409,
        );
      return { newAssignment: assignment, license };
    });

    // Socket notification to assigned user
    socketService.emitToUser(input.userId, "license_assigned", {
      assignmentId: newAssignment.id,
      softwareName: license.name,
      vendor: license.vendor,
      keyPreview: license.licenseKeyPreview,
    });

    return newAssignment;
  }

  // ==========================================
  // REVOKE LICENSE SEAT FROM USER
  // ==========================================

  async revokeSeat(assignmentId: number, _currentUser: AuthUser) {
    const assignment = await db.query.softwareAssignments.findFirst({
      where: and(
        eq(softwareAssignments.id, assignmentId),
        isNull(softwareAssignments.revokedAt),
      ),
    });

    if (!assignment) {
      throw new AppError("Active software assignment not found", 404);
    }

    return db.transaction(async (tx) => {
      await tx
        .select({ id: softwareLicenses.id })
        .from(softwareLicenses)
        .where(eq(softwareLicenses.id, assignment.softwareLicenseId))
        .for("update");

      const [revokedRecord] = await tx
        .update(softwareAssignments)
        .set({
          revokedAt: new Date(),
        })
        .where(
          and(
            eq(softwareAssignments.id, assignmentId),
            isNull(softwareAssignments.revokedAt),
          ),
        )
        .returning();
      if (!revokedRecord)
        throw new AppError(
          "This software assignment has already been revoked",
          409,
        );

      // 2. Decrement seats used
      await tx
        .update(softwareLicenses)
        .set({
          seatsUsed: sql`GREATEST(${softwareLicenses.seatsUsed} - 1, 0)`,
        })
        .where(eq(softwareLicenses.id, assignment.softwareLicenseId));

      return revokedRecord;
    });
  }

  // ==========================================
  // GET MY ASSIGNED SOFTWARE LICENSES
  // ==========================================

  async getMyLicenses(currentUser: AuthUser) {
    const assignments = await db.query.softwareAssignments.findMany({
      where: and(
        eq(softwareAssignments.assignedTo, currentUser.id),
        sql`${softwareAssignments.revokedAt} IS NULL`,
      ),
      with: {
        license: {
          columns: {
            encryptedLicenseKey: false,
          },
        },
      },
    });

    return assignments.map((a) => ({
      assignmentId: a.id,
      assignedAt: a.assignedAt,
      license: a.license,
    }));
  }
}

export const licensesService = new LicensesService();
