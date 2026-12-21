import { db } from "@/db";
import postgres from "postgres";
import { socketService } from "@/common/services/socket.service";
import { ensureInventorySite } from "@/db/inventory-site";
import { auditReference, auditValues } from "@/modules/audit/audit-values";
import { findOpenDamageReport } from "@/modules/damage/open-report";
import { activeMaintenanceStatuses, activeMaintenanceTasks, requiresRepair } from "./asset-lifecycle";
import {
  locations,
  assetCategories,
  assetModels,
  assetRequests,
  assets,
  assetAssignments,
  assetTransfers,
  assetHistory,
  departments,
  damageReports,
  maintenanceTasks,
  users,
} from "@/db/schema";
import { eq, and, or, ilike, sql, count, asc, desc, inArray, isNull, ne, notInArray } from "drizzle-orm";
import { AppError } from "@/common/types";
import type { AuthUser } from "@/common/types";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateModelInput,
  UpdateModelInput,
  ListModelsQuery,
  CreateAssetInput,
  UpdateAssetInput,
  ListAssetsQuery,
} from "./assets.schema";

const catalogDeleteConflicts: Readonly<Record<string, string>> = {
  asset_categories_parent_id_asset_categories_id_fk: "This category has child categories and cannot be deleted.",
  asset_models_category_id_asset_categories_id_fk: "This category is used by asset models and cannot be deleted.",
  asset_requests_category_id_asset_categories_id_fk: "This category is used by asset requests and cannot be deleted.",
  assets_model_id_asset_models_id_fk: "This model is used by registered assets and cannot be deleted.",
  asset_requests_model_id_asset_models_id_fk: "This model is used by asset requests and cannot be deleted.",
};

export class AssetsService {
  // ==========================================
  // LOCATIONS
  // ==========================================

  async listLocations() {
    const allLocations = await db.query.locations.findMany({
      orderBy: [locations.name],
    });

    const assetCounts = await db
      .select({
        locationId: assets.locationId,
        assetCount: count(assets.id),
      })
      .from(assets)
      .groupBy(assets.locationId);

    const countMap = new Map(assetCounts.map((ac) => [ac.locationId, Number(ac.assetCount)]));

    return allLocations.map((loc) => ({
      ...loc,
      assetCount: countMap.get(loc.id) || 0,
    }));
  }

  async getLocationById(id: number) {
    const location = await db.query.locations.findFirst({
      where: eq(locations.id, id),
    });

    if (!location) {
      throw new AppError("Location not found", 404);
    }

    return location;
  }

  // ==========================================
  // CATEGORIES (MAX 3-LEVEL DEPTH ENFORCED)
  // ==========================================

  private async validateCategoryParent(tx: Pick<typeof db, "select">, parentId: number | null, categoryId?: number) {
    const categories = await tx.select({ id: assetCategories.id, parentId: assetCategories.parentId }).from(assetCategories);
    const parents = new Map(categories.map((category) => [category.id, category.parentId]));
    const seen = new Set<number>(categoryId === undefined ? [] : [categoryId]);
    let depth = 1;
    let parent = parentId;
    while (parent !== null) {
      if (seen.has(parent)) throw new AppError("A category cannot be moved under itself or one of its descendants", 400);
      const next = parents.get(parent);
      if (next === undefined) throw new AppError("Parent category does not exist", 400);
      seen.add(parent);
      parent = next;
      depth++;
    }
    if (depth > 3) throw new AppError("Category hierarchy cannot exceed 3 levels", 400);
    if (categoryId === undefined) return;
    const children = new Map<number, number[]>();
    for (const category of categories) {
      if (category.id === categoryId || category.parentId === null) continue;
      const siblings = children.get(category.parentId) ?? [];
      siblings.push(category.id);
      children.set(category.parentId, siblings);
    }
    const pending = [{ id: categoryId, depth }];
    for (const node of pending) {
      for (const child of children.get(node.id) ?? []) {
        if (node.depth >= 3) throw new AppError("Category hierarchy cannot exceed 3 levels", 400);
        pending.push({ id: child, depth: node.depth + 1 });
      }
    }
  }

  async listCategories(includeRequestUsage: boolean) {
    const allCategories = await db.query.assetCategories.findMany({
      with: {
        parent: {
          columns: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [assetCategories.name],
    });

    const [modelCounts, requestedCategories] = await Promise.all([
      db.select({ categoryId: assetModels.categoryId, modelCount: count(assetModels.id) })
        .from(assetModels).groupBy(assetModels.categoryId),
      includeRequestUsage
        ? db.selectDistinct({ id: assetRequests.categoryId }).from(assetRequests)
        : undefined,
    ]);

    const countMap = new Map(modelCounts.map((mc) => [mc.categoryId, Number(mc.modelCount)]));

    const requestedIds = requestedCategories && new Set(requestedCategories.map(({ id }) => id));
    return allCategories.map((cat) => ({
      ...cat,
      modelCount: countMap.get(cat.id) || 0,
      hasRequests: requestedIds?.has(cat.id),
    }));
  }

  async getCategoryById(id: number) {
    const category = await db.query.assetCategories.findFirst({
      where: eq(assetCategories.id, id),
      with: {
        parent: true,
        children: true,
        models: true,
      },
    });

    if (!category) {
      throw new AppError("Category not found", 404);
    }

    return category;
  }

  async createCategory(input: CreateCategoryInput) {
    return db.transaction(async (tx) => {
      await tx.execute(sql`LOCK TABLE ${assetCategories} IN SHARE ROW EXCLUSIVE MODE`);
      if (input.parentId) await this.validateCategoryParent(tx, input.parentId);
      await this.ensureCategoryNameAvailable(tx, input.name, input.parentId ?? null);
      const [newCategory] = await tx.insert(assetCategories).values(input).returning();
      return newCategory;
    });
  }

  async updateCategory(id: number, input: UpdateCategoryInput) {
    return db.transaction(async (tx) => {
      await tx.execute(sql`LOCK TABLE ${assetCategories} IN SHARE ROW EXCLUSIVE MODE`);
      const existing = await tx.query.assetCategories.findFirst({ where: eq(assetCategories.id, id) });
      if (!existing) throw new AppError("Category not found", 404);
      if (input.parentId !== undefined) await this.validateCategoryParent(tx, input.parentId, id);
      const name = input.name ?? existing.name;
      const parentId = input.parentId === undefined ? existing.parentId : input.parentId;
      if (name !== existing.name || parentId !== existing.parentId) {
        await this.ensureCategoryNameAvailable(tx, name, parentId, id);
      }
      if (Object.keys(input).length === 0) return existing;
      const [updated] = await tx.update(assetCategories).set(input).where(eq(assetCategories.id, id)).returning();
      return updated;
    });
  }

  async deleteCategory(id: number) {
    return this.deleteCatalogRecord(assetCategories, id, "Category");
  }

  private async ensureCategoryNameAvailable(tx: Pick<typeof db, "query">, name: string, parentId: number | null, id?: number) {
    const duplicate = await tx.query.assetCategories.findFirst({
      columns: { id: true },
      where: and(
        sql`lower(btrim(${assetCategories.name})) = lower(btrim(${name}::text))`,
        parentId === null ? isNull(assetCategories.parentId) : eq(assetCategories.parentId, parentId),
        id === undefined ? undefined : ne(assetCategories.id, id),
      ),
    });
    if (duplicate) {
      throw new AppError("A category with this name already exists at this level under the same parent.", 409);
    }
  }

  // ==========================================
  // ASSET MODELS
  // ==========================================

  async listModels(query: ListModelsQuery, includeRequestUsage: boolean) {
    const conditions = [];

    if (query.categoryId) {
      conditions.push(eq(assetModels.categoryId, query.categoryId));
    }

    if (query.manufacturer) {
      conditions.push(ilike(assetModels.manufacturer, `%${query.manufacturer}%`));
    }

    if (query.search) {
      const term = `%${query.search}%`;
      conditions.push(
        or(
          ilike(assetModels.modelName, term),
          ilike(assetModels.manufacturer, term),
          ilike(assetModels.description, term)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const allModels = await db.query.assetModels.findMany({
      where: whereClause,
      with: {
        category: {
          columns: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [assetModels.manufacturer, assetModels.modelName],
    });

    const [assetCounts, requestedModels] = await Promise.all([
      db.select({ modelId: assets.modelId, assetCount: count(assets.id) })
        .from(assets).groupBy(assets.modelId),
      includeRequestUsage
        ? db.selectDistinct({ id: assetRequests.modelId }).from(assetRequests)
        : undefined,
    ]);

    const countMap = new Map(assetCounts.map((ac) => [ac.modelId, Number(ac.assetCount)]));

    const requestedIds = requestedModels && new Set(requestedModels.map(({ id }) => id));
    return allModels.map((m) => ({
      ...m,
      assetCount: countMap.get(m.id) || 0,
      hasRequests: requestedIds?.has(m.id),
    }));
  }

  async getModelById(id: number) {
    const model = await db.query.assetModels.findFirst({
      where: eq(assetModels.id, id),
      with: {
        category: true,
        assets: true,
      },
    });

    if (!model) {
      throw new AppError("Asset model not found", 404);
    }

    return model;
  }

  async createModel(input: CreateModelInput) {
    const category = await db.query.assetCategories.findFirst({
      where: eq(assetCategories.id, input.categoryId),
    });
    if (!category) {
      throw new AppError("Selected category does not exist", 400);
    }

    return db.transaction(async (tx) => {
      const manufacturer = await this.canonicalManufacturer(tx, input.manufacturer);
      const [newModel] = await tx.insert(assetModels).values({ ...input, manufacturer }).returning();
      return newModel;
    });
  }

  async updateModel(id: number, input: UpdateModelInput) {
    await this.getModelById(id);

    if (input.categoryId) {
      const category = await db.query.assetCategories.findFirst({
        where: eq(assetCategories.id, input.categoryId),
      });
      if (!category) {
        throw new AppError("Selected category does not exist", 400);
      }
    }

    return db.transaction(async (tx) => {
      const manufacturer = input.manufacturer === undefined
        ? undefined
        : await this.canonicalManufacturer(tx, input.manufacturer);
      const [updated] = await tx.update(assetModels)
        .set({ ...input, ...(manufacturer === undefined ? {} : { manufacturer }) })
        .where(eq(assetModels.id, id))
        .returning();
      return updated;
    });
  }

  async deleteModel(id: number) {
    return this.deleteCatalogRecord(assetModels, id, "Model");
  }

  private async deleteCatalogRecord(table: typeof assetCategories | typeof assetModels, id: number, label: string) {
    try {
      const [deleted] = await db.delete(table).where(eq(table.id, id)).returning({ id: table.id });
      if (!deleted) throw new AppError(`${label} not found`, 404);
      return deleted;
    } catch (error) {
      const pgError = error instanceof Error && error.cause instanceof postgres.PostgresError ? error.cause : error;
      if (pgError instanceof postgres.PostgresError && pgError.code === "23503") {
        const reason = catalogDeleteConflicts[pgError.constraint_name ?? ""];
        throw new AppError(reason ?? `This ${label.toLowerCase()} is linked to other records and cannot be deleted.`, 409);
      }
      throw error;
    }
  }

  private async canonicalManufacturer(tx: Pick<typeof db, "execute" | "query">, manufacturer: string) {
    const key = sql`lower(btrim(${manufacturer}::text))`;
    // Serialize model writes for this manufacturer so concurrent variants reuse one spelling.
    await tx.execute(sql`select pg_advisory_xact_lock(237180945, hashtext(${key}))`);
    const existing = await tx.query.assetModels.findFirst({
      columns: { manufacturer: true },
      where: sql`lower(btrim(${assetModels.manufacturer})) = ${key}`,
      orderBy: asc(assetModels.id),
    });
    return existing?.manufacturer.trim() ?? manufacturer;
  }

  // ==========================================
  // PHYSICAL ASSETS
  // ==========================================

  private assetScope(currentUser: AuthUser) {
    if (currentUser.roles.some((role) => role === "ADMIN" || role === "ASSET_MANAGER")) return undefined;
    const ownAssets = db.select({ id: assetAssignments.assetId }).from(assetAssignments)
      .where(and(eq(assetAssignments.assignedTo, currentUser.id), sql`${assetAssignments.returnedAt} IS NULL`));
    const scopes = [inArray(assets.id, ownAssets)];
    if (currentUser.roles.includes("MANAGER")) {
      const teams = db.select({ id: departments.id }).from(departments).where(eq(departments.managerId, currentUser.id));
      scopes.push(inArray(assets.departmentId, teams));
    }
    if (currentUser.roles.includes("TECHNICIAN")) {
      const assigned = db.select({ id: maintenanceTasks.assetId }).from(maintenanceTasks)
        .where(eq(maintenanceTasks.technicianId, currentUser.id));
      scopes.push(inArray(assets.id, assigned));
    }
    return or(...scopes);
  }

  async listAssets(query: ListAssetsQuery, currentUser: AuthUser) {
    const page = query.page;
    const limit = query.limit;
    const offset = (page - 1) * limit;

    const conditions = [];

    const scope = this.assetScope(currentUser);
    if (scope) conditions.push(scope);

    // 2. Filters
    if (query.status) {
      conditions.push(eq(assets.status, query.status));
    }
    if (query.condition) {
      conditions.push(eq(assets.condition, query.condition));
    }
    if (query.modelId) {
      conditions.push(eq(assets.modelId, query.modelId));
    }
    if (query.categoryId) {
      const models = db.select({ id: assetModels.id }).from(assetModels)
        .where(eq(assetModels.categoryId, query.categoryId));
      conditions.push(inArray(assets.modelId, models));
    }
    if (query.locationId) {
      conditions.push(eq(assets.locationId, query.locationId));
    }
    if (query.departmentId) {
      conditions.push(eq(assets.departmentId, query.departmentId));
    }
    const today = sql`(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date`;
    if (query.warranty === "NONE") conditions.push(isNull(assets.warrantyExpiry));
    else if (query.warranty === "EXPIRED") conditions.push(sql`${assets.warrantyExpiry} < ${today}`);
    else if (query.warranty === "EXPIRING_SOON") conditions.push(sql`${assets.warrantyExpiry} BETWEEN ${today} AND (${today} + 90)`);
    else if (query.warranty === "ACTIVE") conditions.push(sql`${assets.warrantyExpiry} > (${today} + 90)`);

    // 3. Search tag, serial number, or current assignee.
    if (query.search) {
      const term = `%${query.search}%`;
      const matchingCustody = db.select({ id: assetAssignments.assetId }).from(assetAssignments)
        .innerJoin(users, eq(assetAssignments.assignedTo, users.id))
        .where(and(sql`${assetAssignments.returnedAt} IS NULL`,
          ilike(sql`concat_ws(' ', ${users.firstName}, ${users.lastName})`, term)));
      const matchingModels = db.select({ id: assetModels.id }).from(assetModels)
        .where(ilike(sql`concat_ws(' ', ${assetModels.manufacturer}, ${assetModels.modelName})`, term));
      conditions.push(
        or(
          ilike(assets.assetTag, term),
          ilike(assets.serialNumber, term),
          inArray(assets.modelId, matchingModels),
          inArray(assets.id, matchingCustody)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const modelName = db.select({ name: sql`lower(concat_ws(' ', ${assetModels.manufacturer}, ${assetModels.modelName}))` })
      .from(assetModels).where(eq(assetModels.id, assets.modelId));
    const order = {
      oldest: asc(assets.createdAt),
      tag_asc: asc(assets.assetTag),
      tag_desc: desc(assets.assetTag),
      model_asc: sql`(${modelName}) ASC`,
      warranty_asc: sql`${assets.warrantyExpiry} ASC NULLS LAST`,
      warranty_desc: sql`${assets.warrantyExpiry} DESC NULLS LAST`,
      status_asc: sql`${assets.status}::text ASC`,
    };

    // Total Count
    const [totalRecord] = await db
      .select({ count: count() })
      .from(assets)
      .where(whereClause);

    const total = Number(totalRecord?.count || 0);

    // Fetch Assets with Models, Categories, Locations, Departments & Active Custody
    const assetRecords = await db.query.assets.findMany({
      where: whereClause,
      with: {
        model: {
          with: {
            category: true,
          },
        },
        location: true,
        department: true,
        transfers: {
          columns: { id: true },
          where: eq(assetTransfers.status, "PENDING"),
          limit: 1,
        },
        maintenanceTasks: {
          columns: { id: true },
          where: inArray(maintenanceTasks.status, activeMaintenanceStatuses),
          limit: 1,
        },
        assignments: {
          where: sql`${assetAssignments.returnedAt} IS NULL`,
          with: {
            assignedTo: {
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
      orderBy: query.sort
        ? [order[query.sort], asc(assets.id)]
        : [desc(assets.createdAt), desc(assets.id)],
    });

    const formattedAssets = assetRecords.map((a) => {
      const activeCustody = a.assignments[0];
      return {
        id: a.id,
        assetTag: a.assetTag,
        serialNumber: a.serialNumber,
        displayName: `${a.model.manufacturer} ${a.model.modelName} (${a.assetTag})`,
        model: {
          id: a.model.id,
          manufacturer: a.model.manufacturer,
          modelName: a.model.modelName,
          categoryId: a.model.categoryId,
          categoryName: a.model.category.name,
        },
        locationId: a.locationId,
        location: a.location.name,
        department: a.department?.name || null,
        status: a.status,
        condition: a.condition,
        purchaseDate: a.purchaseDate,
        purchaseCost: a.purchaseCost ? Number(a.purchaseCost) : null,
        warrantyExpiry: a.warrantyExpiry,
        createdAt: a.createdAt,
        hasPendingTransfer: a.transfers.length > 0,
        hasActiveMaintenanceTask: a.maintenanceTasks.length > 0,
        assignedTo: activeCustody?.assignedTo
          ? {
              id: activeCustody.assignedTo.id,
              name: `${activeCustody.assignedTo.firstName} ${activeCustody.assignedTo.lastName}`,
              email: activeCustody.assignedTo.email,
              assignedAt: activeCustody.assignedAt,
              receiptConfirmed: activeCustody.receiptConfirmed,
            }
          : null,
      };
    });

    return {
      assets: formattedAssets,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getAssetById(id: number, currentUser?: AuthUser) {
    const asset = await db.query.assets.findFirst({
      where: and(eq(assets.id, id), currentUser ? this.assetScope(currentUser) : undefined),
      with: {
        model: {
          with: {
            category: true,
          },
        },
        location: true,
        department: true,
        createdBy: {
          columns: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        assignments: {
          where: sql`${assetAssignments.returnedAt} IS NULL`,
          with: {
            assignedTo: {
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
              },
            },
          },
        },
        history: {
          with: {
            actor: {
              columns: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy: [desc(assetHistory.createdAt), desc(assetHistory.id)],
          limit: 20,
        },
      },
    });

    if (!asset) {
      throw new AppError("Asset not found", 404);
    }

    const activeCustody = asset.assignments[0];
    const awaitingReceipt = activeCustody && activeCustody.assignedTo.id === currentUser?.id && !activeCustody.receiptConfirmed;
    const incidentReportBlock = asset.status === "LOST"
      ? "This asset is marked lost."
      : awaitingReceipt
      ? "Confirm receipt of this asset before reporting damage or loss."
      : currentUser && await findOpenDamageReport(db, id)
        ? "This asset already has an open damage or loss report."
        : null;

    return {
      ...asset,
      displayName: `${asset.model.manufacturer} ${asset.model.modelName} (${asset.assetTag})`,
      purchaseCost: asset.purchaseCost ? Number(asset.purchaseCost) : null,
      activeCustody: activeCustody || null,
      incidentReportBlock,
    };
  }

  async createAsset(input: CreateAssetInput, actorId: number) {
    // 1. Tag & Serial uniqueness
    const existingTag = await db.query.assets.findFirst({
      where: eq(assets.assetTag, input.assetTag.toUpperCase()),
    });
    if (existingTag) {
      throw new AppError("Asset tag already exists", 409);
    }

    const existingSerial = await db.query.assets.findFirst({
      where: eq(assets.serialNumber, input.serialNumber),
    });
    if (existingSerial) {
      throw new AppError("Serial number already exists", 409);
    }

    // 2. Validate model and department
    const model = await db.query.assetModels.findFirst({
      where: eq(assetModels.id, input.modelId),
    });
    if (!model) {
      throw new AppError("Selected asset model does not exist", 400);
    }

    const department = input.departmentId
      ? await db.query.departments.findFirst({
        where: eq(departments.id, input.departmentId),
      }) : undefined;
    if (input.departmentId && !department) {
      throw new AppError("Selected department does not exist", 400);
    }

    // 3. Create asset and write audit log transactionally
    const { newAsset, repairTask } = await db.transaction(async (tx) => {
      const location = await ensureInventorySite(tx);

      const [inserted] = await tx
        .insert(assets)
        .values({
          assetTag: input.assetTag.toUpperCase(),
          serialNumber: input.serialNumber,
          modelId: input.modelId,
          locationId: location.id,
          departmentId: input.departmentId,
          purchaseDate: input.purchaseDate,
          purchaseCost: input.purchaseCost == null ? null : String(input.purchaseCost),
          warrantyExpiry: input.warrantyExpiry,
          status: input.status,
          condition: input.condition,
          createdBy: actorId,
        })
        .returning();

      if (!inserted) {
        throw new AppError("Failed to insert asset record", 500);
      }

      // Log CREATED in asset_history
      await tx.insert(assetHistory).values({
        assetId: inserted.id,
        actorId,
        eventType: "CREATED",
        description: `Physical asset registered with tag [${inserted.assetTag}] at location [${location.name}]`,
        newValue: JSON.stringify({
          status: inserted.status,
          condition: inserted.condition,
          location: auditReference(location),
          department: auditReference(department),
          serialNumber: inserted.serialNumber,
          purchaseDate: inserted.purchaseDate,
          purchaseCost: inserted.purchaseCost,
          warrantyExpiry: inserted.warrantyExpiry,
        }),
      });

      if (inserted.status !== "UNDER_REPAIR") return { newAsset: inserted };

      const [task] = await tx.insert(maintenanceTasks).values({
        assetId: inserted.id,
        assignedBy: actorId,
        maintenanceType: "CORRECTIVE",
        description: `Corrective maintenance requested at registration. Condition: ${inserted.condition}.`,
      }).returning({ id: maintenanceTasks.id });
      if (!task) throw new AppError("Failed to create a maintenance task for this asset", 500);

      await tx.insert(assetHistory).values({
        assetId: inserted.id,
        actorId,
        eventType: "STATUS_CHANGED",
        description: `Corrective maintenance task #${task.id} opened during registration.`,
        ...auditValues({}, { maintenanceStatus: "PENDING" }),
      });

      return { newAsset: inserted, repairTask: task };
    });

    if (repairTask) {
      const event = {
        taskId: repairTask.id,
        assetTag: newAsset.assetTag,
        maintenanceType: "CORRECTIVE",
      };
      socketService.emitToRole("ASSET_MANAGER", "maintenance_scheduled", event);
      socketService.emitToRole("ADMIN", "maintenance_scheduled", event);
    }

    return newAsset;
  }

  async updateAsset(id: number, input: UpdateAssetInput, actorId: number) {
    const updatedAsset = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(assets).where(eq(assets.id, id)).for("no key update");
      if (!existing) throw new AppError("Asset not found", 404);

      if (input.status && input.status !== existing.status && existing.status === "LOST") {
        const pendingLoss = await tx.query.damageReports.findFirst({
          where: and(eq(damageReports.assetId, id), eq(damageReports.reportType, "LOSS"),
            inArray(damageReports.status, ["PENDING", "UNDER_REVIEW"])),
          columns: { id: true },
        });
        if (pendingLoss) throw new AppError("Review the open loss report before changing the asset status", 409);
      }

      if (input.status === "RETIRED" || input.status === "AVAILABLE") {
        if (input.status === "AVAILABLE" && requiresRepair(input.condition ?? existing.condition)) {
          throw new AppError("Damaged or non-functional assets cannot be made available.", 409);
        }
        if ((await activeMaintenanceTasks(tx, id).limit(1)).length || await findOpenDamageReport(tx, id)) {
          throw new AppError("Close open maintenance tasks and incident reports before changing this asset status.", 409);
        }
      }

      const departmentChanged = input.departmentId !== undefined && input.departmentId !== existing.departmentId;
      const departmentIds = [existing.departmentId, input.departmentId].filter((value) => value != null);
      const departmentNames = departmentChanged && departmentIds.length
        ? await tx.select({ id: departments.id, name: departments.name }).from(departments)
          .where(inArray(departments.id, departmentIds))
        : [];
      const newDepartment = departmentNames.find((department) => department.id === input.departmentId);
      if (departmentChanged && input.departmentId != null && !newDepartment) throw new AppError("Department does not exist", 400);

      const openCustody = tx.select({ id: assetAssignments.assetId }).from(assetAssignments)
        .where(isNull(assetAssignments.returnedAt));
      const [updated] = await tx
        .update(assets)
        .set({
          ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
          ...(input.purchaseDate !== undefined ? { purchaseDate: input.purchaseDate } : {}),
          ...(input.purchaseCost !== undefined
            ? { purchaseCost: input.purchaseCost == null ? null : String(input.purchaseCost) }
            : {}),
          ...(input.warrantyExpiry !== undefined ? { warrantyExpiry: input.warrantyExpiry } : {}),
          ...(input.status ? { status: input.status } : {}),
          ...(input.condition ? { condition: input.condition } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(assets.id, id), input.status === "RETIRED" ? notInArray(assets.id, openCustody) : undefined))
        .returning();

      if (!updated) {
        if (input.status === "RETIRED") throw new AppError("Return this asset before retiring it.", 409);
        throw new AppError("Failed to update asset", 500);
      }

      const changes = auditValues({
        status: existing.status,
        condition: existing.condition,
        department: auditReference(departmentNames.find(({ id }) => id === existing.departmentId)),
        purchaseDate: existing.purchaseDate,
        purchaseCost: existing.purchaseCost,
        warrantyExpiry: existing.warrantyExpiry,
      }, {
        status: updated.status,
        condition: updated.condition,
        department: auditReference(newDepartment),
        purchaseDate: updated.purchaseDate,
        purchaseCost: updated.purchaseCost,
        warrantyExpiry: updated.warrantyExpiry,
      });
      if (changes) {
        const statusChanged = updated.status !== existing.status;
        const retired = statusChanged && updated.status === "RETIRED";
        await tx.insert(assetHistory).values({
          assetId: id,
          actorId,
          eventType: retired ? "RETIRED" : "STATUS_CHANGED",
          description: statusChanged
            ? `Asset status changed from [${existing.status}] to [${updated.status}]` +
              (retired && input.retirementNotes ? `. ${input.retirementNotes}` : "")
            : "Asset details updated.",
          ...changes,
        });
      }

      return updated;
    });

    return updatedAsset;
  }
}

export const assetsService = new AssetsService();
