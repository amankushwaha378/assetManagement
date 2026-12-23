import { db } from "@/db";
import {
  departments,
  authAuditEvents,
  users,
  roles,
  userRoles,
  assets,
  assetAssignments,
  assetRequests,
  assetReturns,
  maintenanceTasks,
  softwareAssignments,
  openReturnStatuses,
} from "@/db/schema";
import {
  eq,
  and,
  or,
  ilike,
  sql,
  count,
  asc,
  desc,
  inArray,
  isNull,
  ne,
} from "drizzle-orm";
import postgres from "postgres";
import { AppError } from "@/common/types";
import {
  generateTemporaryPassword,
  hashPassword,
} from "@/common/utils/password.util";
import { socketService } from "@/common/services/socket.service";
import type { AuthUser, DataScope } from "@/common/types";
import { roleCapabilities } from "./role-capabilities";
import type {
  CreateDepartmentInput,
  UpdateDepartmentInput,
  CreateUserInput,
  UpdateUserInput,
  UpdateOwnProfileInput,
  ListUsersQuery,
} from "./users.schema";

export class UsersService {
  private ensureEditableAccount<T extends { isSuperAdmin: boolean }>(
    user: T | undefined,
  ): T {
    if (!user) throw new AppError("User not found", 404);
    if (user.isSuperAdmin)
      throw new AppError(
        "The Super Admin account is locked in Administration",
        403,
      );
    return user;
  }

  private teamDepartments(user: AuthUser) {
    return db
      .select({ id: departments.id })
      .from(departments)
      .where(
        or(
          eq(departments.managerId, user.id),
          user.departmentId === null
            ? undefined
            : eq(departments.id, user.departmentId),
        ),
      );
  }

  private teamUsers(user: AuthUser) {
    return or(
      eq(users.id, user.id),
      inArray(users.departmentId, this.teamDepartments(user)),
    );
  }

  async listTeamProfileIds(viewer: AuthUser) {
    const profiles = await db
      .select({ id: users.id })
      .from(users)
      .where(this.teamUsers(viewer));
    return profiles.map(({ id }) => id);
  }

  private async preserveActiveAdministrator(
    tx: Pick<typeof db, "select">,
    userId: number,
    remainingRoles: number[],
  ) {
    const [admin] = await tx
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.name, "ADMIN"))
      .for("update");
    if (!admin || remainingRoles.includes(admin.id)) return;
    const activeAdmins = await tx
      .select({ id: users.id })
      .from(userRoles)
      .innerJoin(users, eq(userRoles.userId, users.id))
      .where(and(eq(userRoles.roleId, admin.id), eq(users.isActive, true)));
    if (activeAdmins.length === 1 && activeAdmins[0]?.id === userId) {
      throw new AppError(
        "The last active administrator must retain access",
        409,
      );
    }
  }

  // ==========================================
  // DEPARTMENTS
  // ==========================================

  async listDepartments() {
    const allDepartments = await db.query.departments.findMany({
      with: {
        manager: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: [departments.name],
    });

    // Compute active member count per department
    const memberCounts = await db
      .select({
        departmentId: users.departmentId,
        memberCount: count(users.id),
      })
      .from(users)
      .where(
        and(eq(users.isActive, true), sql`${users.departmentId} IS NOT NULL`),
      )
      .groupBy(users.departmentId);

    const countMap = new Map(
      memberCounts.map((mc) => [mc.departmentId, Number(mc.memberCount)]),
    );

    return allDepartments.map((dept) => ({
      ...dept,
      memberCount: countMap.get(dept.id) || 0,
    }));
  }

  async getDepartmentById(id: number) {
    const department = await db.query.departments.findFirst({
      where: eq(departments.id, id),
      with: {
        manager: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        members: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            isActive: true,
          },
        },
      },
    });

    if (!department) {
      throw new AppError("Department not found", 404);
    }

    return department;
  }

  async createDepartment(input: CreateDepartmentInput) {
    return db.transaction(async (tx) => {
      await tx.execute(
        sql`LOCK TABLE ${departments} IN SHARE ROW EXCLUSIVE MODE`,
      );
      await this.ensureDepartmentNameAvailable(tx, input.name);
      if (input.managerId != null)
        await this.ensureEligibleManager(tx, input.managerId);
      const [newDept] = await tx.insert(departments).values(input).returning();
      return newDept;
    });
  }

  async updateDepartment(id: number, input: UpdateDepartmentInput) {
    return db.transaction(async (tx) => {
      await tx.execute(
        sql`LOCK TABLE ${departments} IN SHARE ROW EXCLUSIVE MODE`,
      );
      const existing = await tx.query.departments.findFirst({
        where: eq(departments.id, id),
      });
      if (!existing) throw new AppError("Department not found", 404);
      if (input.name !== undefined && input.name !== existing.name) {
        await this.ensureDepartmentNameAvailable(tx, input.name, id);
      }

      if (input.managerId !== undefined && input.managerId !== null) {
        await this.ensureEligibleManager(tx, input.managerId);
      }

      // An empty edit has nothing to write.
      if (Object.keys(input).length === 0) return existing;
      const [updated] = await tx
        .update(departments)
        .set(input)
        .where(eq(departments.id, id))
        .returning();
      return updated;
    });
  }

  private async ensureEligibleManager(
    tx: Pick<typeof db, "select">,
    userId: number,
  ) {
    // Role changes and deactivation take the same user row lock.
    const [user] = await tx
      .select({ isActive: users.isActive })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!user) throw new AppError("Selected manager does not exist", 400);
    if (!user.isActive)
      throw new AppError("Select an active user as department manager.", 400);

    if (!(await this.hasManagerRole(tx, userId))) {
      throw new AppError("The selected user must have the Manager role.", 400);
    }
  }

  private async hasManagerRole(tx: Pick<typeof db, "select">, userId: number) {
    const [managerRole] = await tx
      .select({ id: roles.id })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(and(eq(userRoles.userId, userId), eq(roles.name, "MANAGER")));
    return Boolean(managerRole);
  }

  private async ensureNoManagedDepartments(
    tx: Pick<typeof db, "query">,
    userId: number,
    action: string,
  ) {
    const department = await tx.query.departments.findFirst({
      columns: { name: true },
      where: eq(departments.managerId, userId),
    });
    if (department) {
      throw new AppError(
        `Reassign or clear this user as manager of ${department.name} before ${action}.`,
        409,
      );
    }
  }

  private async ensureDepartmentNameAvailable(
    tx: Pick<typeof db, "query">,
    name: string,
    id?: number,
  ) {
    const duplicate = await tx.query.departments.findFirst({
      columns: { id: true },
      where: and(
        sql`lower(btrim(${departments.name})) = lower(btrim(${name}::text))`,
        id === undefined ? undefined : ne(departments.id, id),
      ),
    });
    if (duplicate)
      throw new AppError("A department with this name already exists.", 409);
  }

  async deleteDepartment(id: number) {
    try {
      const [deleted] = await db
        .delete(departments)
        .where(eq(departments.id, id))
        .returning({ id: departments.id });
      if (!deleted) throw new AppError("Department not found", 404);
      return deleted;
    } catch (error) {
      const pgError =
        error instanceof Error && error.cause instanceof postgres.PostgresError
          ? error.cause
          : error;
      if (
        pgError instanceof postgres.PostgresError &&
        pgError.code === "23503"
      ) {
        switch (pgError.constraint_name) {
          case "users_department_id_departments_id_fk":
            throw new AppError(
              "Move all users assigned to this department before removing it.",
              409,
            );
          case "assets_department_id_departments_id_fk":
            throw new AppError(
              "Move all assets assigned to this department before removing it.",
              409,
            );
          case "asset_transfers_from_department_id_departments_id_fk":
          case "asset_transfers_to_department_id_departments_id_fk":
            throw new AppError(
              "This department is linked to transfer history and must be kept.",
              409,
            );
          default:
            throw new AppError(
              "This department is still linked to other records.",
              409,
            );
        }
      }
      throw error;
    }
  }

  // ==========================================
  // USERS
  // ==========================================

  async listUsers(
    query: ListUsersQuery,
    currentUser: AuthUser,
    dataScope: DataScope = "ALL",
  ) {
    const page = query.page;
    const limit = query.limit;
    const offset = (page - 1) * limit;

    const conditions = [];

    // 1. Data scope enforcement
    if (dataScope === "TEAM") {
      conditions.push(this.teamUsers(currentUser));
    } else if (dataScope === "OWN") {
      conditions.push(eq(users.id, currentUser.id));
    }

    // 2. Query filters
    if (query.departmentId) {
      conditions.push(eq(users.departmentId, query.departmentId));
    }
    if (query.roleId) {
      const roleMembers = db
        .select({ id: userRoles.userId })
        .from(userRoles)
        .where(eq(userRoles.roleId, query.roleId));
      conditions.push(inArray(users.id, roleMembers));
    }

    if (query.roleName) {
      const roleMembers = db
        .select({ id: userRoles.userId })
        .from(userRoles)
        .innerJoin(roles, eq(roles.id, userRoles.roleId))
        .where(eq(roles.name, query.roleName));
      conditions.push(inArray(users.id, roleMembers));
    }

    if (query.isActive !== undefined) {
      conditions.push(eq(users.isActive, query.isActive));
    }

    if (query.search) {
      const searchTerm = `%${query.search}%`;
      conditions.push(
        or(
          ilike(
            sql`concat_ws(' ', ${users.firstName}, ${users.lastName})`,
            searchTerm,
          ),
          ilike(users.email, searchTerm),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get total count
    const [totalRecord] = await db
      .select({ count: count() })
      .from(users)
      .where(whereClause);

    const total = Number(totalRecord?.count || 0);

    // Fetch users with relations
    const fullName = sql`lower(concat_ws(' ', ${users.firstName}, ${users.lastName}))`;
    const order = {
      newest: [desc(users.createdAt), desc(users.id)],
      oldest: [asc(users.createdAt), asc(users.id)],
      name_asc: [asc(fullName), asc(users.id)],
      name_desc: [desc(fullName), asc(users.id)],
    };
    const userRecords = await db.query.users.findMany({
      where: whereClause,
      columns: {
        passwordHash: false,
      },
      with: {
        department: {
          columns: {
            id: true,
            name: true,
          },
        },
        userRoles: {
          with: {
            role: true,
          },
        },
      },
      limit,
      offset,
      orderBy: order[query.sort ?? "newest"],
    });

    const formattedUsers = userRecords.map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      departmentId: u.departmentId,
      departmentName: u.department?.name || null,
      isActive: u.isActive,
      isSuperAdmin: u.isSuperAdmin,
      createdAt: u.createdAt,
      roles: u.userRoles.map((ur) => ur.role.name),
    }));

    return {
      users: formattedUsers,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getOwnProfile(viewer: AuthUser) {
    const profile = await db.query.users.findFirst({
      where: and(eq(users.id, viewer.id), eq(users.isActive, true)),
      columns: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        isActive: true,
        createdAt: true,
      },
      with: {
        department: {
          columns: { name: true },
          with: { manager: { columns: { firstName: true, lastName: true } } },
        },
      },
    });
    if (!profile) throw new AppError("User not found", 404);
    return { ...profile, roles: viewer.roles };
  }

  async updateOwnProfile(
    id: number,
    { firstName, lastName }: UpdateOwnProfileInput,
  ) {
    const [profile] = await db
      .update(users)
      .set({ firstName, lastName, updatedAt: new Date() })
      .where(and(eq(users.id, id), eq(users.isActive, true)))
      .returning({ firstName: users.firstName, lastName: users.lastName });
    if (!profile) throw new AppError("User not found", 404);
    return profile;
  }

  async getUserById(id: number, viewer: AuthUser) {
    if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) {
      throw new AppError("User not found", 404);
    }
    const companyWide = viewer.roles.some(
      (role) => role === "ADMIN" || role === "ASSET_MANAGER",
    );
    const user = await db.query.users.findFirst({
      where: and(
        eq(users.id, id),
        companyWide ? undefined : this.teamUsers(viewer),
      ),
      columns: {
        passwordHash: false,
      },
      with: {
        department: {
          with: {
            manager: { columns: { id: true, firstName: true, lastName: true } },
          },
        },
        userRoles: {
          with: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError("User not found", 404);
    }

    const assetIdentity = {
      columns: { id: true, assetTag: true },
      with: {
        model: {
          columns: { modelName: true, manufacturer: true },
          with: { category: { columns: { name: true } } },
        },
      },
    } as const;
    const [assignments, requests, licenses, maintenance, managedDepartments] =
      await Promise.all([
        db.query.assetAssignments.findMany({
          where: eq(assetAssignments.assignedTo, id),
          columns: {
            id: true,
            assignedAt: true,
            returnedAt: true,
            expectedReturnDate: true,
            receiptConfirmed: true,
          },
          orderBy: [
            desc(assetAssignments.assignedAt),
            desc(assetAssignments.id),
          ],
          with: {
            asset: {
              ...assetIdentity,
              with: {
                ...assetIdentity.with,
                location: { columns: { name: true } },
              },
            },
            returns: {
              where: inArray(assetReturns.status, openReturnStatuses),
              columns: { id: true, status: true, expectedReturnDate: true },
              orderBy: [desc(assetReturns.id)],
              limit: 1,
            },
          },
        }),
        db.query.assetRequests.findMany({
          where: eq(assetRequests.requestedBy, id),
          columns: { id: true, status: true, createdAt: true },
          with: { category: { columns: { name: true } } },
          orderBy: [desc(assetRequests.createdAt), desc(assetRequests.id)],
        }),
        db.query.softwareAssignments.findMany({
          where: and(
            eq(softwareAssignments.assignedTo, id),
            isNull(softwareAssignments.revokedAt),
          ),
          columns: { id: true, assignedAt: true },
          with: {
            license: {
              columns: { name: true, vendor: true, expiryDate: true },
            },
          },
          orderBy: [
            desc(softwareAssignments.assignedAt),
            desc(softwareAssignments.id),
          ],
        }),
        db.query.maintenanceTasks.findMany({
          where: eq(maintenanceTasks.technicianId, id),
          columns: { id: true, maintenanceType: true, status: true },
          with: { asset: assetIdentity },
          orderBy: [
            desc(maintenanceTasks.createdAt),
            desc(maintenanceTasks.id),
          ],
        }),
        db
          .select({
            id: departments.id,
            name: departments.name,
            memberCount: db.$count(
              users,
              eq(users.departmentId, departments.id),
            ),
            assetCount: db.$count(
              assets,
              eq(assets.departmentId, departments.id),
            ),
          })
          .from(departments)
          .where(
            and(
              eq(departments.managerId, id),
              companyWide
                ? undefined
                : inArray(departments.id, this.teamDepartments(viewer)),
            ),
          )
          .orderBy(desc(departments.createdAt), desc(departments.id)),
      ]);

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      departmentId: user.departmentId,
      department: user.department,
      isActive: user.isActive,
      isSuperAdmin: user.isSuperAdmin,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      roles: user.userRoles.map((ur) => ur.role),
      activeAssets: assignments
        .filter((a) => !a.returnedAt)
        .map((a) => ({
          assignmentId: a.id,
          assetId: a.asset.id,
          assetTag: a.asset.assetTag,
          modelName: a.asset.model.modelName,
          manufacturer: a.asset.model.manufacturer,
          categoryName: a.asset.model.category.name,
          locationName: a.asset.location.name,
          assignedAt: a.assignedAt,
          expectedReturnDate: a.expectedReturnDate,
          receiptConfirmed: a.receiptConfirmed,
          pendingReturn: a.returns[0] ?? null,
        })),
      requests,
      licenses,
      maintenance,
      managedDepartments,
      custodyHistory: assignments.map(
        ({ id, asset, assignedAt, returnedAt }) => ({
          id,
          asset,
          assignedAt,
          returnedAt,
        }),
      ),
    };
  }

  async createUser(input: CreateUserInput, actor: AuthUser) {
    // 1. Email uniqueness check
    const existingEmail = await db.query.users.findFirst({
      where: eq(users.email, input.email.toLowerCase()),
    });
    if (existingEmail) {
      throw new AppError("Email address is already registered", 409);
    }

    // 2. Validate department if supplied
    if (input.departmentId) {
      const deptExists = await db.query.departments.findFirst({
        where: eq(departments.id, input.departmentId),
      });
      if (!deptExists) {
        throw new AppError("Selected department does not exist", 400);
      }
    }

    // 3. Validate roles exist
    const rolesList = await db.query.roles.findMany({
      where: inArray(roles.id, input.roleIds),
    });
    if (rolesList.length !== input.roleIds.length) {
      throw new AppError("One or more selected roles are invalid", 400);
    }
    if (
      rolesList.some((role) => role.name === "ADMIN") &&
      !actor.roles.includes("ADMIN")
    ) {
      throw new AppError("Only Administrators can assign the Admin role", 403);
    }

    // 4. Hash password with Argon2id
    const passwordHash = await hashPassword(input.password);

    // 5. Create user and assign roles transactionally
    const newUser = await db.transaction(async (tx) => {
      const [insertedUser] = await tx
        .insert(users)
        .values({
          firstName: input.firstName,
          lastName: input.lastName,
          email: input.email.toLowerCase(),
          passwordHash,
          mustChangePassword: true,
          departmentId: input.departmentId,
          isActive: true,
        })
        .returning();

      if (!insertedUser) {
        throw new AppError("Failed to create user record", 500);
      }

      await tx.insert(userRoles).values(
        input.roleIds.map((roleId) => ({
          userId: insertedUser.id,
          roleId,
        })),
      );

      return insertedUser;
    });

    return {
      id: newUser.id,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      email: newUser.email,
      departmentId: newUser.departmentId,
      isActive: newUser.isActive,
      mustChangePassword: newUser.mustChangePassword,
      roles: rolesList.map((r) => r.name),
    };
  }

  async resetPassword(userId: number, actorId: number) {
    this.ensureEditableAccount(
      await db.query.users.findFirst({
        where: eq(users.id, userId),
        columns: { isSuperAdmin: true },
      }),
    );
    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    const version = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(users)
        .set({
          passwordHash,
          mustChangePassword: true,
          sessionVersion: sql`${users.sessionVersion} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning({ sessionVersion: users.sessionVersion });
      if (!updated) throw new AppError("User not found", 404);
      await tx
        .insert(authAuditEvents)
        .values({ userId, actorId, eventType: "PASSWORD_RESET" });
      return updated.sessionVersion;
    });
    socketService.disconnectSessionVersion(userId, version - 1);
    return { temporaryPassword };
  }

  async updateUser(id: number, input: UpdateUserInput) {
    const existing = this.ensureEditableAccount(
      await db.query.users.findFirst({
        where: eq(users.id, id),
        columns: { email: true, isSuperAdmin: true },
      }),
    );

    if (input.email && input.email.toLowerCase() !== existing.email) {
      const emailTaken = await db.query.users.findFirst({
        where: eq(users.email, input.email.toLowerCase()),
      });
      if (emailTaken) {
        throw new AppError("Email is already taken by another user", 409);
      }
    }

    if (input.departmentId !== undefined && input.departmentId !== null) {
      const deptExists = await db.query.departments.findFirst({
        where: eq(departments.id, input.departmentId),
      });
      if (!deptExists) {
        throw new AppError("Department does not exist", 400);
      }
    }

    return db.transaction(async (tx) => {
      if (input.isActive === false) {
        // Role updates take the same user lock before changing role membership.
        await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, id))
          .for("update");
        const [adminRole] = await tx
          .select({ id: roles.id })
          .from(userRoles)
          .innerJoin(roles, eq(userRoles.roleId, roles.id))
          .where(and(eq(userRoles.userId, id), eq(roles.name, "ADMIN")));
        if (adminRole)
          throw new AppError(
            "Administrator accounts cannot be deactivated",
            409,
          );
        await this.ensureNoManagedDepartments(tx, id, "deactivating them");
      }
      const [updated] = await tx
        .update(users)
        .set({
          ...(input.firstName ? { firstName: input.firstName } : {}),
          ...(input.lastName ? { lastName: input.lastName } : {}),
          ...(input.email ? { email: input.email.toLowerCase() } : {}),
          ...(input.departmentId !== undefined
            ? { departmentId: input.departmentId }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, id))
        .returning({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          departmentId: users.departmentId,
          isActive: users.isActive,
        });

      return updated;
    });
  }

  async updateUserRoles(userId: number, roleIds: number[]) {
    this.ensureEditableAccount(
      await db.query.users.findFirst({
        where: eq(users.id, userId),
        columns: { isSuperAdmin: true },
      }),
    );

    const validRoles = await db.query.roles.findMany({
      where: inArray(roles.id, roleIds),
    });
    if (validRoles.length !== roleIds.length) {
      throw new AppError("One or more selected roles are invalid", 400);
    }

    await db.transaction(async (tx) => {
      await this.preserveActiveAdministrator(tx, userId, roleIds);
      await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, userId))
        .for("update");
      if (
        !validRoles.some(({ name }) => name === "MANAGER") &&
        (await this.hasManagerRole(tx, userId))
      ) {
        await this.ensureNoManagedDepartments(
          tx,
          userId,
          "removing the Manager role",
        );
      }
      // Remove current roles
      await tx.delete(userRoles).where(eq(userRoles.userId, userId));
      // Insert new roles
      await tx.insert(userRoles).values(
        roleIds.map((roleId) => ({
          userId,
          roleId,
        })),
      );
    });

    return {
      userId,
      roles: validRoles.map((r) => r.name),
    };
  }

  async listRoles() {
    return db.query.roles.findMany({
      orderBy: [roles.name],
    });
  }

  async getRolePolicy() {
    const listedRoles = await this.listRoles();
    const capabilities = Object.fromEntries(
      listedRoles.map(({ id, name }) => [id, roleCapabilities(name)]),
    );
    return { capabilities };
  }
}

export const usersService = new UsersService();
