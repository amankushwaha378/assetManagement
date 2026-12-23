import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { and, eq, inArray, like, ne } from "drizzle-orm";
import { sign } from "hono/jwt";
import { todayDate } from "@/common/utils/calendar-date.util";

const databaseUrl = process.env.ASSETFLOW_TEST_DATABASE_URL;
if (!databaseUrl)
  throw new Error(
    "Set ASSETFLOW_TEST_DATABASE_URL to a migrated, seeded verification database.",
  );
process.env.DATABASE_URL = databaseUrl;
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.LICENSE_ENCRYPTION_KEY = randomBytes(32).toString("hex");

const { app } = await import("@/app");
const { db } = await import("@/db");
const {
  assetAssignments,
  assetCategories,
  assetModels,
  assetRequests,
  assetReturns,
  assetTransfers,
  assets,
  assignmentReceipts,
  damageReports,
  departments,
  locations,
  maintenanceTasks,
  notifications,
  userRoles,
  users,
} = await import("@/db/schema");
const roleRecords = await db.query.roles.findMany();
const model = await db.query.assetModels.findFirst();
assert.ok(model, "Seed the verification database with asset models");
const department = await db.query.departments.findFirst();
assert.ok(department, "Seed a source department");
const destination = await db.query.departments.findFirst({
  where: ne(departments.id, department.id),
});
assert.ok(destination, "Seed a destination department");
const fixtureUsers: number[] = [];
const suffix = crypto.randomUUID();
let assetId: number | undefined;
let fulfillmentRequestId: number | undefined;
let legacyLocationId: number | undefined;
const registeredAssetIds: number[] = [];
const catalogModelIds: number[] = [];
const catalogDepartmentIds: number[] = [];
const catalogCategoryIds: number[] = [];
const catalogRequestIds: number[] = [];
type HolderAssignment = {
  hasOpenDamageReport: boolean;
  returnedAt: string | null;
  lossReportId: number | null;
  custodyIncident: null | {
    id: number;
    reportType: string;
    status: string;
    description: string;
    reviewNote: string | null;
    reviewedBy: { lastName: string } | null;
    maintenanceTasks: {
      id: number;
      status: string;
      completedAt: string | null;
      completionNotes: string | null;
    }[];
  };
};

async function fixture(role: string, label: string) {
  const roleId = roleRecords.find(({ name }) => name === role)?.id;
  assert.ok(roleId, `Seed the ${role} role`);
  const [user] = await db
    .insert(users)
    .values({
      email: `${label}-${suffix}@example.test`,
      firstName: "Test",
      lastName: label,
      passwordHash: await Bun.password.hash(randomBytes(24).toString("hex"), {
        algorithm: "argon2id",
      }),
    })
    .returning({ id: users.id });
  assert.ok(user);
  fixtureUsers.push(user.id);
  await db.insert(userRoles).values({ userId: user.id, roleId });
  const token = await sign(
    {
      userId: user.id,
      sessionVersion: 0,
      exp: Math.floor(Date.now() / 1000) + 300,
    },
    process.env.JWT_SECRET!,
    "HS256",
  );
  return { id: user.id, token };
}

function request(token: string, path: string, method: string, body?: object) {
  return app.request(`/api/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function expect<T = unknown>(
  token: string,
  path: string,
  status: number,
  method: string,
  body?: object,
) {
  const response = await request(token, path, method, body);
  const payload = (await response.json()) as { data: T; message?: string };
  assert.equal(
    response.status,
    status,
    `${method} ${path}: ${payload.message ?? ""}`,
  );
  return payload.data;
}

async function returnNotificationRecipients(returnId: number) {
  const rows = await db
    .select({ userId: notifications.userId })
    .from(notifications)
    .where(
      and(
        eq(notifications.notificationType, "RETURN"),
        inArray(notifications.userId, fixtureUsers),
        like(notifications.message, `%RET-${returnId}%`),
      ),
    );
  return rows.map(({ userId }) => userId).sort((a, b) => a - b);
}

async function verifyOldestPagination(
  token: string,
  path: string,
  oldestId?: number,
) {
  const separator = path.includes("?") ? "&" : "?";
  const rows = await expect<{ id: number }[]>(
    token,
    `${path}${separator}limit=100`,
    200,
    "GET",
  );
  assert.ok(rows.length >= 2);
  const first = await expect<{ id: number }[]>(
    token,
    `${path}${separator}sort=oldest&limit=1&page=1`,
    200,
    "GET",
  );
  const second = await expect<{ id: number }[]>(
    token,
    `${path}${separator}sort=oldest&limit=1&page=2`,
    200,
    "GET",
  );
  assert.equal(first[0]?.id, oldestId ?? rows.at(-1)?.id);
  assert.equal(second[0]?.id, rows.at(-2)?.id);
}

try {
  const admin = await fixture("ADMIN", "admin");
  const assetManager = await fixture("ASSET_MANAGER", "asset-manager");
  const dualRole = await fixture("ADMIN", "dual-role");
  const assetManagerRole = roleRecords.find(
    ({ name }) => name === "ASSET_MANAGER",
  );
  assert.ok(assetManagerRole);
  await db
    .insert(userRoles)
    .values({ userId: dualRole.id, roleId: assetManagerRole.id });
  const holder = await fixture("EMPLOYEE", "holder");
  const outsider = await fixture("EMPLOYEE", "outsider");
  const technician = await fixture("TECHNICIAN", "technician");
  const replacement = await fixture("TECHNICIAN", "replacement");
  const { capabilities } = await expect<{
    capabilities: Record<number, { name: string; scope: string }[]>;
  }>(admin.token, "/roles/policy", 200, "GET");
  const capabilityScopes = (capabilityName: string) =>
    Object.fromEntries(
      roleRecords.map(({ id, name }) => [
        name,
        capabilities[id]?.find(({ name }) => name === capabilityName)?.scope,
      ]),
    );
  const executionScopes = capabilityScopes("Execute maintenance tasks");
  assert.equal(executionScopes.ADMIN, "ALL");
  assert.equal(executionScopes.TECHNICIAN, "ASSIGNED");
  assert.equal(executionScopes.ASSET_MANAGER, undefined);
  assert.deepEqual(capabilityScopes("Fulfill approved asset requests"), {
    ADMIN: "ALL",
    ASSET_MANAGER: "ALL",
    EMPLOYEE: undefined,
    MANAGER: undefined,
    TECHNICIAN: undefined,
  });
  const selfApprovalScopes = capabilityScopes("Approve own asset requests");
  assert.equal(selfApprovalScopes.ADMIN, "OWN");
  assert.equal(selfApprovalScopes.MANAGER, undefined);
  const departmentName = `Operations ${suffix}`;
  const departmentAttempts = await Promise.all([
    request(admin.token, "/departments", "POST", { name: departmentName }),
    request(admin.token, "/departments", "POST", {
      name: ` ${departmentName.toUpperCase()} `,
    }),
  ]);
  assert.deepEqual(
    departmentAttempts.map(({ status }) => status).sort(),
    [201, 409],
  );
  const createdDepartment = departmentAttempts.find(
    ({ status }) => status === 201,
  )!;
  const { data: departmentRecord } = (await createdDepartment.json()) as {
    data: { id: number };
  };
  catalogDepartmentIds.push(departmentRecord.id);
  await expect(admin.token, `/departments/${departmentRecord.id}`, 200, "PUT", {
    name: departmentName.toLowerCase(),
  });
  await expect(admin.token, `/departments/${departmentRecord.id}`, 409, "PUT", {
    name: department.name.toUpperCase(),
  });
  const manager = await fixture("MANAGER", "manager");
  const inactiveManager = await fixture("MANAGER", "inactive-manager");
  const employeeRole = roleRecords.find(({ name }) => name === "EMPLOYEE");
  const managerRole = roleRecords.find(({ name }) => name === "MANAGER");
  assert.ok(employeeRole && managerRole);
  await expect(admin.token, `/users/${inactiveManager.id}`, 200, "PUT", {
    isActive: false,
  });
  const eligibleManagers = await expect<{ id: number }[]>(
    admin.token,
    `/users?roleName=MANAGER&isActive=true&search=${suffix}`,
    200,
    "GET",
  );
  assert.deepEqual(
    eligibleManagers.map(({ id }) => id),
    [manager.id],
  );
  await expect(admin.token, "/departments", 400, "POST", {
    name: `Invalid manager ${suffix}`,
    managerId: holder.id,
  });
  const departmentPath = `/departments/${departmentRecord.id}`;
  await expect(admin.token, departmentPath, 400, "PUT", {
    managerId: inactiveManager.id,
  });
  await expect(admin.token, departmentPath, 400, "PUT", {
    managerId: admin.id,
  });
  await expect(admin.token, departmentPath, 200, "PUT", {
    managerId: manager.id,
  });
  const secondDepartment = await expect<{ id: number }>(
    admin.token,
    "/departments",
    201,
    "POST",
    {
      name: `Second team ${suffix}`,
      managerId: manager.id,
    },
  );
  catalogDepartmentIds.push(secondDepartment.id);
  await expect(admin.token, `/users/${manager.id}`, 409, "PUT", {
    isActive: false,
  });
  const rolePath = `/users/${manager.id}/roles`;
  const employeeOnly = { roleIds: [employeeRole.id] };
  await expect(admin.token, rolePath, 409, "PUT", employeeOnly);
  await expect(admin.token, departmentPath, 200, "PUT", { managerId: null });
  await expect(admin.token, rolePath, 409, "PUT", employeeOnly);
  await expect(admin.token, `/departments/${secondDepartment.id}`, 200, "PUT", {
    managerId: null,
  });
  await expect(admin.token, rolePath, 200, "PUT", employeeOnly);
  await expect(admin.token, rolePath, 200, "PUT", {
    roleIds: [managerRole.id],
  });
  const [appointment, removal] = await Promise.all([
    request(admin.token, departmentPath, "PUT", { managerId: manager.id }),
    request(admin.token, rolePath, "PUT", employeeOnly),
  ]);
  if (appointment.status === 200) {
    assert.equal(removal.status, 409);
    await expect(admin.token, departmentPath, 200, "PUT", { managerId: null });
  } else {
    assert.equal(appointment.status, 400);
    assert.equal(removal.status, 200);
  }

  const createCategory = async (name: string) => {
    const created = await expect<{ id: number }>(
      admin.token,
      "/categories",
      201,
      "POST",
      { name },
    );
    catalogCategoryIds.push(created.id);
    return created;
  };
  const displayName = `Displays ${suffix}`;
  const display = await createCategory(displayName);
  const accessories = await createCategory(`Accessories ${suffix}`);
  await expect(admin.token, "/categories", 409, "POST", {
    name: `  ${displayName.toUpperCase()}  `,
  });
  await expect(admin.token, `/categories/${display.id}`, 200, "PUT", {
    name: displayName.toUpperCase(),
  });
  await expect(admin.token, `/categories/${accessories.id}`, 409, "PUT", {
    name: displayName,
  });
  const categoryDetail = await expect<{
    id: number;
    name: string;
    models: unknown[];
  }>(admin.token, `/categories/${display.id}`, 200, "GET");
  assert.equal(categoryDetail.name, displayName.toUpperCase());
  assert.deepEqual(categoryDetail.models, []);
  assert.deepEqual(Object.keys(categoryDetail).sort(), [
    "createdAt",
    "description",
    "id",
    "models",
    "name",
  ]);

  const keyboardName = `Keyboards ${suffix}`;
  const categoryAttempts = await Promise.all([
    request(admin.token, "/categories", "POST", { name: keyboardName }),
    request(admin.token, "/categories", "POST", {
      name: keyboardName.toUpperCase(),
    }),
  ]);
  assert.deepEqual(
    categoryAttempts.map(({ status }) => status).sort(),
    [201, 409],
  );
  const createdCategory = categoryAttempts.find(
    ({ status }) => status === 201,
  )!;
  const { data: categoryRecord } = (await createdCategory.json()) as {
    data: { id: number };
  };
  catalogCategoryIds.push(categoryRecord.id);
  const createCatalogModel = async (
    manufacturer: string,
    modelName: string,
    categoryId = model.categoryId,
  ) => {
    const created = await expect<{ id: number; manufacturer: string }>(
      admin.token,
      "/models",
      201,
      "POST",
      {
        manufacturer,
        modelName,
        categoryId,
      },
    );
    catalogModelIds.push(created.id);
    return created;
  };
  const brand = `Samsung ${suffix}`;
  const firstModel = await createCatalogModel(brand, "Galaxy Alpha");
  const secondModel = await createCatalogModel(
    `  ${brand.toUpperCase()}  `,
    "Galaxy Beta",
  );
  assert.notEqual(secondModel.id, firstModel.id);
  assert.equal(secondModel.manufacturer, brand);
  await expect(admin.token, "/models", 409, "POST", {
    manufacturer: brand.toLowerCase(),
    modelName: " galaxy alpha ",
    categoryId: model.categoryId,
  });
  const updatedModel = await expect<{ manufacturer: string }>(
    admin.token,
    `/models/${secondModel.id}`,
    200,
    "PUT",
    {
      manufacturer: brand.toLowerCase(),
    },
  );
  assert.equal(updatedModel.manufacturer, brand);
  const newBrand = `New Maker ${suffix}`;
  const [racingModel, racingVariant] = await Promise.all([
    createCatalogModel(newBrand, "Early Model"),
    createCatalogModel(newBrand.toUpperCase(), "Later Model", accessories.id),
  ]);
  assert.equal(racingModel.manufacturer, racingVariant.manufacturer);

  const unusedCategory = await createCategory(`Unused ${suffix}`);
  await expect(holder.token, `/categories/${unusedCategory.id}`, 403, "DELETE");
  await expect(admin.token, `/categories/${unusedCategory.id}`, 200, "DELETE");
  await expect(admin.token, `/categories/${unusedCategory.id}`, 404, "GET");
  await expect(holder.token, `/models/${firstModel.id}`, 403, "DELETE");
  await expect(assetManager.token, `/models/${firstModel.id}`, 200, "DELETE");
  await expect(admin.token, `/models/${firstModel.id}`, 404, "GET");
  await expect(admin.token, `/categories/${accessories.id}`, 409, "DELETE");

  const requestedCategory = await createCategory(`Special equipment ${suffix}`);
  const requestFixtures = await db
    .insert(assetRequests)
    .values([
      {
        requestedBy: holder.id,
        categoryId: requestedCategory.id,
        reason: "Category request",
        status: "CANCELLED",
      },
      {
        requestedBy: holder.id,
        categoryId: model.categoryId,
        modelId: secondModel.id,
        reason: "Model request",
        status: "CANCELLED",
      },
    ])
    .returning({ id: assetRequests.id });
  catalogRequestIds.push(...requestFixtures.map(({ id }) => id));
  await expect(
    admin.token,
    `/categories/${requestedCategory.id}`,
    409,
    "DELETE",
  );
  await expect(admin.token, `/models/${secondModel.id}`, 409, "DELETE");
  const categoryList = await expect<{ id: number; hasRequests?: boolean }[]>(
    admin.token,
    "/categories",
    200,
    "GET",
  );
  assert.equal(
    categoryList.find(({ id }) => id === requestedCategory.id)?.hasRequests,
    true,
  );
  const modelList = await expect<{ id: number; hasRequests?: boolean }[]>(
    assetManager.token,
    "/models",
    200,
    "GET",
  );
  assert.equal(
    modelList.find(({ id }) => id === secondModel.id)?.hasRequests,
    true,
  );
  assert.equal(
    modelList.find(({ id }) => id === racingModel.id)?.hasRequests,
    false,
  );
  const accessoryModels = await expect<{ id: number }[]>(
    admin.token,
    `/models?categoryId=${accessories.id}`,
    200,
    "GET",
  );
  assert.deepEqual(
    accessoryModels.map(({ id }) => id),
    [racingVariant.id],
  );

  const register = async (label: string, modelId = model.id) => {
    const registered = await expect<{ id: number; locationId: number }>(
      admin.token,
      "/assets",
      201,
      "POST",
      {
        assetTag: `SITE-${label}-${suffix}`,
        serialNumber: `SITE-${label}-${suffix}`,
        modelId,
      },
    );
    registeredAssetIds.push(registered.id);
    return registered;
  };
  const firstRegistered = await register("FIRST");
  const secondRegistered = await register("SECOND", racingModel.id);
  await expect(admin.token, `/models/${racingModel.id}`, 409, "DELETE");
  assert.equal(secondRegistered.locationId, firstRegistered.locationId);
  const filteredAssets = await expect<{ id: number }[]>(
    admin.token,
    `/assets?categoryId=${model.categoryId}&search=${suffix}`,
    200,
    "GET",
  );
  assert.ok(filteredAssets.some(({ id }) => id === firstRegistered.id));
  const emptyReport = await expect<unknown[]>(
    admin.token,
    `/reports/inventory?categoryId=${accessories.id}`,
    200,
    "GET",
  );
  assert.deepEqual(emptyReport, []);
  await verifyOldestPagination(
    admin.token,
    `/assets?search=${suffix}`,
    firstRegistered.id,
  );
  const registeredAccessory = await register("ACCESSORY", racingVariant.id);
  const accessoryReport = await expect<{ id: number; category: string }[]>(
    admin.token,
    `/reports/inventory?categoryId=${accessories.id}`,
    200,
    "GET",
  );
  assert.deepEqual(
    accessoryReport.map(({ id, category }) => ({ id, category })),
    [{ id: registeredAccessory.id, category: `Accessories ${suffix}` }],
  );
  const site = await expect<{ name: string }>(
    admin.token,
    `/locations/${firstRegistered.locationId}`,
    200,
    "GET",
  );
  assert.equal(site.name, "Main Site");
  const [location] = await db
    .insert(locations)
    .values({ name: `Legacy branch ${suffix}` })
    .returning({ id: locations.id });
  assert.ok(location);
  legacyLocationId = location.id;
  const [asset] = await db
    .insert(assets)
    .values({
      assetTag: `INC-${suffix}`,
      serialNumber: suffix,
      modelId: model.id,
      locationId: location.id,
      departmentId: department.id,
      status: "ASSIGNED",
    })
    .returning({ id: assets.id });
  assert.ok(asset);
  assetId = asset.id;
  const [assignment] = await db
    .insert(assetAssignments)
    .values({
      assetId,
      assignedTo: holder.id,
      assignedBy: admin.id,
    })
    .returning({ id: assetAssignments.id });
  assert.ok(assignment);
  const assignmentId = assignment.id;
  const damage = {
    assetId,
    reportType: "DAMAGE",
    incidentDate: todayDate(),
    description: "Screen damaged in transit",
  };
  const loss = { ...damage, reportType: "LOSS" };

  await expect(holder.token, "/damage-reports", 409, "POST", damage);
  await expect(holder.token, "/damage-reports", 409, "POST", loss);
  await expect(outsider.token, "/damage-reports", 403, "POST", damage);
  assert.equal(
    (
      await db
        .select()
        .from(damageReports)
        .where(eq(damageReports.assetId, assetId))
    ).length,
    0,
  );

  await expect(
    holder.token,
    `/assignments/${assignmentId}/confirm-receipt`,
    200,
    "POST",
  );
  const preventiveDamage = { ...damage, maintenanceType: "PREVENTIVE" };
  const simultaneous = await Promise.all(
    [holder.token, admin.token].map((token) =>
      request(token, "/damage-reports", "POST", preventiveDamage),
    ),
  );
  assert.deepEqual(simultaneous.map(({ status }) => status).sort(), [201, 409]);
  const created = (await simultaneous
    .find(({ status }) => status === 201)!
    .json()) as { data: { id: number; maintenanceType: string } };
  assert.equal(created.data.maintenanceType, "PREVENTIVE");
  await expect(holder.token, "/damage-reports", 409, "POST", loss);
  const assignmentPath = `/assignments/${assignmentId}`;
  const detail = await expect<HolderAssignment>(
    holder.token,
    assignmentPath,
    200,
    "GET",
  );
  assert.equal(detail.hasOpenDamageReport, true);
  assert.equal(detail.custodyIncident?.id, created.data.id);
  assert.equal(detail.custodyIncident?.status, "PENDING");
  assert.equal(detail.custodyIncident?.description, damage.description);
  assert.deepEqual(detail.custodyIncident?.maintenanceTasks, []);
  await expect(outsider.token, assignmentPath, 404, "GET");

  await expect(
    admin.token,
    `/damage-reports/${created.data.id}/review`,
    200,
    "POST",
    {
      status: "RESOLVED",
      resolution: "Schedule diagnostics",
      createMaintenanceTask: true,
      technicianId: technician.id,
    },
  );
  const task = await db.query.maintenanceTasks.findFirst({
    where: eq(maintenanceTasks.damageReportId, created.data.id),
  });
  assert.ok(task);
  assert.equal(task.maintenanceType, "PREVENTIVE");
  const taskPath = `/maintenance-tasks/${task.id}`;
  await expect(assetManager.token, taskPath, 403, "PATCH", {
    status: "IN_PROGRESS",
  });
  await expect(replacement.token, taskPath, 403, "PATCH", {
    status: "IN_PROGRESS",
  });
  await expect(technician.token, taskPath, 200, "PATCH", {
    status: "IN_PROGRESS",
  });
  const inProgress = await expect<HolderAssignment>(
    holder.token,
    assignmentPath,
    200,
    "GET",
  );
  assert.equal(
    inProgress.custodyIncident?.maintenanceTasks[0]?.status,
    "IN_PROGRESS",
  );
  assert.equal(inProgress.custodyIncident?.reviewNote, "Schedule diagnostics");
  assert.equal(inProgress.custodyIncident?.reviewedBy?.lastName, "admin");
  assert.ok(
    !Object.hasOwn(inProgress.custodyIncident!.maintenanceTasks[0]!, "cost"),
  );
  await expect(holder.token, "/damage-reports", 409, "POST", damage);
  const reassigned = await expect<{ technicianId: number }>(
    assetManager.token,
    taskPath,
    200,
    "PATCH",
    {
      technicianId: replacement.id,
    },
  );
  assert.equal(reassigned.technicianId, replacement.id);
  await db
    .insert(userRoles)
    .values({ userId: replacement.id, roleId: assetManagerRole.id });
  await expect(replacement.token, taskPath, 200, "PATCH", {
    status: "COMPLETED",
    completionNotes: "Repairs verified",
    resultingCondition: "GOOD",
  });
  await db
    .delete(userRoles)
    .where(
      and(
        eq(userRoles.userId, replacement.id),
        eq(userRoles.roleId, assetManagerRole.id),
      ),
    );
  const finished = await expect<HolderAssignment>(
    holder.token,
    assignmentPath,
    200,
    "GET",
  );
  assert.equal(finished.hasOpenDamageReport, false);
  assert.equal(finished.custodyIncident?.status, "RESOLVED");
  assert.equal(
    finished.custodyIncident?.maintenanceTasks[0]?.status,
    "COMPLETED",
  );
  assert.ok(finished.custodyIncident?.maintenanceTasks[0]?.completedAt);
  assert.equal(finished.custodyIncident?.reviewNote, "Schedule diagnostics");
  assert.equal(
    finished.custodyIncident?.maintenanceTasks[0]?.completionNotes,
    "Repairs verified",
  );
  await db
    .update(damageReports)
    .set({
      resolution: `Resolved via Maintenance Task #${task.id}. Notes: Repairs verified`,
    })
    .where(eq(damageReports.id, created.data.id));
  const legacy = await expect<HolderAssignment>(
    holder.token,
    assignmentPath,
    200,
    "GET",
  );
  assert.equal(legacy.custodyIncident?.reviewNote, "Schedule diagnostics");

  const second = await expect<{ id: number; maintenanceType: string }>(
    admin.token,
    "/damage-reports",
    201,
    "POST",
    damage,
  );
  assert.equal(second.maintenanceType, "CORRECTIVE");
  const operatorReport = await expect<HolderAssignment>(
    holder.token,
    assignmentPath,
    200,
    "GET",
  );
  assert.equal(operatorReport.custodyIncident?.id, second.id);
  const returned = await expect<{ id: number }>(
    holder.token,
    "/returns",
    201,
    "POST",
    {
      assignmentId,
      reason: "Return for inspection",
    },
  );
  await expect(holder.token, "/returns", 409, "POST", {
    assignmentId,
    reason: "Duplicate return",
  });
  assert.deepEqual(await returnNotificationRecipients(returned.id), [
    admin.id,
    assetManager.id,
    dualRole.id,
  ]);
  await expect(admin.token, `/returns/${returned.id}/inspect`, 409, "POST", {
    inspectedCondition: "GOOD",
    outcome: "AVAILABLE",
  });
  const [, competingReport] = await Promise.all([
    expect(admin.token, `/returns/${returned.id}/inspect`, 200, "POST", {
      inspectedCondition: "DAMAGED",
      outcome: "DAMAGE",
      inspectionNotes: "Matches already reported incident",
    }),
    request(holder.token, "/damage-reports", "POST", loss),
  ]);
  assert.ok([403, 409].includes(competingReport.status));
  assert.equal(
    (
      await db
        .select()
        .from(damageReports)
        .where(eq(damageReports.assetId, assetId))
    ).length,
    2,
  );
  const formerCustody = await expect<HolderAssignment>(
    holder.token,
    assignmentPath,
    200,
    "GET",
  );
  assert.equal(formerCustody.custodyIncident, null);
  await expect(holder.token, "/damage-reports", 403, "POST", loss);

  await expect(
    admin.token,
    `/damage-reports/${second.id}/review`,
    200,
    "POST",
    {
      status: "RESOLVED",
      resolution: "Damage reviewed after return",
      verifiedCondition: "GOOD",
    },
  );
  assert.equal(
    (await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))
      ?.status,
    "AVAILABLE",
  );
  const directAssignment = {
    assetId,
    assignedTo: holder.id,
    assignmentReason: "Workstation collection",
  };
  await expect(admin.token, "/transfers", 400, "POST", {
    assetId,
    toDepartmentId: department.id,
    transferReason: "Already in this department",
  });
  const transfer = await expect<{
    id: number;
    fromLocationId: number;
    toLocationId: number;
  }>(admin.token, "/transfers", 201, "POST", {
    assetId,
    toDepartmentId: destination.id,
    transferReason: "Move stock to the receiving department",
    immediateComplete: false,
  });
  assert.equal(transfer.fromLocationId, location.id);
  assert.equal(transfer.toLocationId, location.id);
  await expect(admin.token, "/assignments", 409, "POST", directAssignment);
  await expect(admin.token, `/transfers/${transfer.id}/complete`, 200, "POST");
  const transferredAsset = await db.query.assets.findFirst({
    where: eq(assets.id, assetId),
  });
  assert.equal(transferredAsset?.departmentId, destination.id);
  assert.equal(transferredAsset?.locationId, location.id);
  const fulfillment = await expect<{ id: number }>(
    holder.token,
    "/requests",
    201,
    "POST",
    {
      categoryId: model.categoryId,
      modelId: model.id,
      reason: "Workstation for daily work",
    },
  );
  fulfillmentRequestId = fulfillment.id;
  const fulfillmentPath = `/requests/${fulfillment.id}`;
  type ApprovalDetails = {
    pendingApprover: { id: number; lastName: string } | null;
    approvals: { approver: { id: number } }[];
  };
  const unassignedReview = await expect<ApprovalDetails>(
    holder.token,
    fulfillmentPath,
    200,
    "GET",
  );
  assert.equal(unassignedReview.pendingApprover, null);
  await expect(outsider.token, fulfillmentPath, 403, "GET");

  await expect(admin.token, rolePath, 200, "PUT", {
    roleIds: [managerRole.id],
  });
  await expect(admin.token, departmentPath, 200, "PUT", {
    managerId: manager.id,
  });
  const peerManager = await fixture("MANAGER", "peer-manager");
  await db.insert(userRoles).values([
    { userId: peerManager.id, roleId: employeeRole.id },
    { userId: assetManager.id, roleId: employeeRole.id },
  ]);
  const departmentMembers = [
    holder.id,
    manager.id,
    peerManager.id,
    assetManager.id,
  ];
  await db
    .update(users)
    .set({ departmentId: departmentRecord.id })
    .where(inArray(users.id, [holder.id, peerManager.id, assetManager.id]));
  await db
    .update(users)
    .set({ departmentId: department.id })
    .where(eq(users.id, manager.id));
  try {
    // The earlier concurrent submissions allow either reporter to win.
    await db
      .update(damageReports)
      .set({ reportedBy: holder.id })
      .where(eq(damageReports.id, created.data.id));
    const incidentPath = `/damage-reports/${created.data.id}`;
    await expect(manager.token, incidentPath, 200, "GET");
    await expect(peerManager.token, incidentPath, 404, "GET");
    const teamReports = await expect<{ id: number }[]>(
      manager.token,
      `/damage-reports?assetId=${assetId}`,
      200,
      "GET",
    );
    assert.ok(teamReports.some(({ id }) => id === created.data.id));
    const peerReports = await expect<{ id: number }[]>(
      peerManager.token,
      `/damage-reports?assetId=${assetId}`,
      200,
      "GET",
    );
    assert.deepEqual(peerReports, []);
    const pendingReview = await expect<ApprovalDetails>(
      holder.token,
      fulfillmentPath,
      200,
      "GET",
    );
    assert.equal(pendingReview.pendingApprover?.id, manager.id);
    assert.equal(pendingReview.pendingApprover.lastName, "manager");
    const approval = { decision: "APPROVED" };
    await expect(
      assetManager.token,
      `${fulfillmentPath}/review`,
      403,
      "POST",
      approval,
    );
    for (const requester of [
      manager,
      peerManager,
      assetManager,
      admin,
      outsider,
    ]) {
      const ownRequest: { id: number } = await expect<{ id: number }>(
        requester.token,
        "/requests",
        201,
        "POST",
        {
          categoryId: model.categoryId,
          reason: "Equipment for daily work",
        },
      );
      catalogRequestIds.push(ownRequest.id);
      if (requester.id === manager.id) {
        const personalRequests: { id: number }[] = await expect<
          { id: number }[]
        >(manager.token, `/requests?requestedBy=${manager.id}`, 200, "GET");
        assert.deepEqual(
          personalRequests.map(({ id }) => id),
          [ownRequest.id],
        );
      }
      const path: string = `/requests/${ownRequest.id}`;
      const details: ApprovalDetails = await expect<ApprovalDetails>(
        requester.token,
        path,
        200,
        "GET",
      );
      assert.equal(details.pendingApprover, null);
      const managerQueue = await expect<{ id: number }[]>(
        manager.token,
        `/requests?reviewQueue=true&requestedBy=${requester.id}`,
        200,
        "GET",
      );
      assert.deepEqual(managerQueue, []);
      await expect(manager.token, `${path}/review`, 403, "POST", approval);
      if (requester.id === admin.id) {
        await expect(admin.token, `${path}/review`, 403, "POST", {
          decision: "REJECTED",
          remarks: "This request is no longer needed",
        });
      }
      await expect(admin.token, `${path}/review`, 200, "POST", approval);
    }
    const queue = await expect<{ id: number }[]>(
      manager.token,
      "/requests?reviewQueue=true&status=PENDING",
      200,
      "GET",
    );
    assert.deepEqual(
      queue.map(({ id }) => id),
      [fulfillment.id],
    );
    await expect(
      manager.token,
      `${fulfillmentPath}/review`,
      200,
      "POST",
      approval,
    );
  } finally {
    await db
      .update(users)
      .set({ departmentId: null })
      .where(inArray(users.id, departmentMembers));
  }
  const recordedReview = await expect<ApprovalDetails>(
    holder.token,
    fulfillmentPath,
    200,
    "GET",
  );
  assert.equal(recordedReview.pendingApprover, null);
  assert.equal(recordedReview.approvals[0]?.approver.id, manager.id);
  const requestedAssignment = {
    assetId,
    assignedTo: holder.id,
    requestId: fulfillment.id,
  };
  await expect(manager.token, "/assignments", 403, "POST", requestedAssignment);
  const repairCustody = await expect<{ id: number }>(
    admin.token,
    "/assignments",
    201,
    "POST",
    requestedAssignment,
  );
  assert.equal(
    (
      await db.query.assetRequests.findFirst({
        where: eq(assetRequests.id, fulfillment.id),
      })
    )?.status,
    "FULFILLED",
  );
  const repairReturn = await expect<{ id: number }>(
    assetManager.token,
    "/returns",
    201,
    "POST",
    {
      assignmentId: repairCustody.id,
      reason: "Battery failure",
    },
  );
  assert.deepEqual(await returnNotificationRecipients(repairReturn.id), [
    holder.id,
  ]);
  await expect(holder.token, `/returns/${repairReturn.id}`, 200, "GET");
  await expect(outsider.token, `/returns/${repairReturn.id}`, 404, "GET");
  const holderReturns = await expect<{ id: number }[]>(
    holder.token,
    "/returns",
    200,
    "GET",
  );
  assert.ok(holderReturns.some(({ id }) => id === repairReturn.id));
  const repairReturnPath = `/returns/${repairReturn.id}`;
  await expect(admin.token, `${repairReturnPath}/receive`, 200, "POST");
  await expect(admin.token, `${repairReturnPath}/inspection`, 409, "POST", {
    inspectedCondition: "NON_FUNCTIONAL",
    outcome: "AVAILABLE",
  });
  await expect(admin.token, `${repairReturnPath}/inspection`, 200, "POST", {
    inspectedCondition: "GOOD",
    outcome: "AVAILABLE",
  });
  const preventiveTask = await expect<{ id: number }>(
    admin.token,
    "/maintenance-tasks",
    201,
    "POST",
    {
      assetId,
      maintenanceType: "PREVENTIVE",
      description: "Scheduled inspection",
      technicianId: technician.id,
    },
  );
  const inventory = () =>
    expect<{ id: number; hasActiveMaintenanceTask: boolean }[]>(
      admin.token,
      "/assets",
      200,
      "GET",
    );
  assert.equal(
    (await inventory()).find((row) => row.id === assetId)
      ?.hasActiveMaintenanceTask,
    true,
  );
  await expect(admin.token, `${repairReturnPath}/complete`, 409, "POST");
  await expect(admin.token, `${repairReturnPath}/inspection`, 200, "POST", {
    inspectedCondition: "NON_FUNCTIONAL",
    outcome: "UNDER_REPAIR",
    inspectionNotes: "Battery will not charge",
  });
  const correctiveTasks = () =>
    db.query.maintenanceTasks.findMany({
      where: (tasks, { and, eq }) =>
        and(
          eq(tasks.assetId, assetId!),
          eq(tasks.maintenanceType, "CORRECTIVE"),
        ),
    });
  assert.equal((await correctiveTasks()).length, 0);
  await expect(admin.token, `${repairReturnPath}/complete`, 200, "POST");
  await expect(admin.token, `${repairReturnPath}/complete`, 400, "POST");
  const tasksAfterReturn = await correctiveTasks();
  assert.equal(tasksAfterReturn.length, 1);
  const [returnTask] = tasksAfterReturn;
  assert.ok(returnTask);
  assert.equal(returnTask.id, preventiveTask.id);
  assert.equal(returnTask.status, "PENDING");
  assert.equal(returnTask.technicianId, technician.id);
  assert.equal(returnTask.damageReportId, null);
  assert.ok(returnTask.description.includes("Scheduled inspection"));
  assert.ok(returnTask.description.includes(`RET-${repairReturn.id}`));
  assert.ok(returnTask.description.includes("Battery will not charge"));
  assert.equal(
    (
      await db
        .select()
        .from(damageReports)
        .where(eq(damageReports.assetId, assetId))
    ).length,
    2,
  );
  const returnedAsset = await db.query.assets.findFirst({
    where: eq(assets.id, assetId),
  });
  assert.equal(returnedAsset?.status, "UNDER_REPAIR");
  assert.equal(returnedAsset?.condition, "NON_FUNCTIONAL");
  assert.ok(
    (
      await db.query.assetAssignments.findFirst({
        where: eq(assetAssignments.id, repairCustody.id),
      })
    )?.returnedAt,
  );
  await expect(admin.token, `/assets/${assetId}`, 409, "PUT", {
    status: "RETIRED",
  });
  await expect(
    admin.token,
    `/maintenance-tasks/${returnTask.id}`,
    200,
    "PATCH",
    { status: "CANCELLED" },
  );
  assert.equal(
    (await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))
      ?.status,
    "UNDER_REPAIR",
  );
  assert.equal(
    (await inventory()).find((row) => row.id === assetId)
      ?.hasActiveMaintenanceTask,
    false,
  );
  const followUp = {
    assetId,
    maintenanceType: "CORRECTIVE",
    description: "Investigate battery failure",
  };
  const failedRepair = await expect<{ id: number }>(
    admin.token,
    "/maintenance-tasks",
    201,
    "POST",
    followUp,
  );
  await expect(
    admin.token,
    `/maintenance-tasks/${failedRepair.id}`,
    409,
    "PATCH",
    { status: "COMPLETED" },
  );
  await expect(
    admin.token,
    `/maintenance-tasks/${failedRepair.id}`,
    200,
    "PATCH",
    {
      status: "COMPLETED",
      resultingCondition: "NON_FUNCTIONAL",
    },
  );
  assert.equal(
    (await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))
      ?.status,
    "UNDER_REPAIR",
  );
  const successfulRepair = await expect<{ id: number }>(
    admin.token,
    "/maintenance-tasks",
    201,
    "POST",
    followUp,
  );
  await expect(
    admin.token,
    `/maintenance-tasks/${successfulRepair.id}`,
    200,
    "PATCH",
    {
      status: "COMPLETED",
      resultingCondition: "GOOD",
    },
  );
  assert.equal(
    (await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))
      ?.status,
    "AVAILABLE",
  );
  const legacyTask = await expect<{ id: number }>(
    admin.token,
    "/maintenance-tasks",
    201,
    "POST",
    followUp,
  );
  await db
    .update(assets)
    .set({ status: "RETIRED" })
    .where(eq(assets.id, assetId));
  await expect(
    admin.token,
    `/maintenance-tasks/${legacyTask.id}`,
    200,
    "PATCH",
    {
      status: "COMPLETED",
      resultingCondition: "GOOD",
    },
  );
  assert.equal(
    (await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))
      ?.status,
    "RETIRED",
  );
  await expect(admin.token, `/assets/${assetId}`, 200, "PUT", {
    status: "AVAILABLE",
  });

  const [newCustody] = await db
    .insert(assetAssignments)
    .values({
      assetId,
      assignedTo: holder.id,
      assignedBy: admin.id,
      receiptConfirmed: true,
    })
    .returning({ id: assetAssignments.id });
  assert.ok(newCustody);
  const newCustodyPath = `/assignments/${newCustody.id}`;
  const directResolution = await expect<{ id: number }>(
    holder.token,
    "/damage-reports",
    201,
    "POST",
    damage,
  );
  await expect(
    admin.token,
    `/damage-reports/${directResolution.id}/review`,
    200,
    "POST",
    {
      status: "RESOLVED",
      resolution: "Handled without a maintenance task",
      verifiedCondition: "GOOD",
    },
  );
  assert.equal(
    (await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))
      ?.status,
    "ASSIGNED",
  );

  const plannedTask = {
    assetId,
    maintenanceType: "PREVENTIVE",
    description: "Scheduled inspection",
    technicianId: technician.id,
  };
  const attempts = await Promise.all([
    request(admin.token, "/maintenance-tasks", "POST", plannedTask),
    request(admin.token, "/maintenance-tasks", "POST", {
      ...plannedTask,
      maintenanceType: "CORRECTIVE",
    }),
  ]);
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [201, 409]);
  const existingTask = (
    (await attempts.find(({ status }) => status === 201)!.json()) as {
      data: { id: number };
    }
  ).data;
  await expect(
    admin.token,
    `/maintenance-tasks/${existingTask.id}`,
    200,
    "PATCH",
    { status: "IN_PROGRESS" },
  );
  await expect(admin.token, "/maintenance-tasks", 409, "POST", plannedTask);
  const reportWhileInRepair = await expect<{ id: number }>(
    holder.token,
    "/damage-reports",
    201,
    "POST",
    damage,
  );
  const reportsWithTasks = await expect<
    { id: number; asset: { maintenanceTasks: { id: number }[] } }[]
  >(admin.token, `/damage-reports?assetId=${assetId}`, 200, "GET");
  assert.deepEqual(
    reportsWithTasks.find((row) => row.id === reportWhileInRepair.id)?.asset
      .maintenanceTasks,
    [{ id: existingTask.id }],
  );
  await expect(
    admin.token,
    `/damage-reports/${reportWhileInRepair.id}/review`,
    409,
    "POST",
    {
      status: "UNDER_REVIEW",
      resolution: "Schedule corrective work",
      createMaintenanceTask: true,
    },
  );
  await expect(
    admin.token,
    `/damage-reports/${reportWhileInRepair.id}/review`,
    200,
    "POST",
    {
      status: "REJECTED",
      resolution: "Inspection ruled out the reported damage",
      verifiedCondition: "FAIR",
    },
  );
  const assetAfterRejection = await db.query.assets.findFirst({
    where: eq(assets.id, assetId),
  });
  assert.equal(assetAfterRejection?.status, "UNDER_REPAIR");
  assert.equal(assetAfterRejection?.condition, "FAIR");

  const pendingReturn = await expect<{ id: number }>(
    admin.token,
    "/returns",
    201,
    "POST",
    {
      assignmentId: newCustody.id,
      reason: "Return scheduled before loss",
    },
  );
  assert.deepEqual(await returnNotificationRecipients(pendingReturn.id), [
    holder.id,
  ]);
  const rejectedLoss = await expect<{ id: number }>(
    holder.token,
    "/damage-reports",
    201,
    "POST",
    loss,
  );
  await expect(
    admin.token,
    `/damage-reports/${rejectedLoss.id}/review`,
    200,
    "POST",
    {
      status: "REJECTED",
      resolution: "Asset located onsite",
    },
  );
  assert.equal(
    (await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))
      ?.status,
    "UNDER_REPAIR",
  );

  const validLoss = await expect<{ id: number }>(
    admin.token,
    "/damage-reports",
    201,
    "POST",
    loss,
  );
  const activePath = `/assignments?activeOnly=true&assetId=${assetId}`;
  const activeDuringReview = await expect<{ id: number }[]>(
    holder.token,
    activePath,
    200,
    "GET",
  );
  assert.deepEqual(
    activeDuringReview.map(({ id }) => id),
    [newCustody.id],
  );
  await expect(holder.token, "/damage-reports", 409, "POST", damage);
  await expect(admin.token, "/damage-reports", 409, "POST", loss);
  await expect(admin.token, "/maintenance-tasks", 400, "POST", plannedTask);
  await verifyOldestPagination(admin.token, `/audit/events?assetId=${assetId}`);
  await verifyOldestPagination(holder.token, "/notifications");
  await verifyOldestPagination(
    admin.token,
    `/users?search=${suffix}`,
    admin.id,
  );
  const directory = await expect<{ lastName: string }[]>(
    admin.token,
    `/users?search=${suffix}&sort=name_asc&limit=1`,
    200,
    "GET",
  );
  assert.equal(directory[0]?.lastName, "admin");
  await expect(
    admin.token,
    `/maintenance-tasks/${existingTask.id}`,
    409,
    "PATCH",
    { status: "COMPLETED" },
  );
  assert.equal(
    (await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))
      ?.status,
    "LOST",
  );
  await expect(admin.token, `/assets/${assetId}`, 409, "PUT", {
    status: "AVAILABLE",
  });
  await expect(
    admin.token,
    `/returns/${pendingReturn.id}/inspect`,
    409,
    "POST",
    {
      inspectedCondition: "DAMAGED",
      outcome: "DAMAGE",
    },
  );
  const resolveLoss = {
    status: "RESOLVED",
    resolution: "Loss confirmed after search",
  };
  await expect(
    admin.token,
    `/damage-reports/${validLoss.id}/review`,
    409,
    "POST",
    { ...resolveLoss, createMaintenanceTask: true },
  );
  assert.equal(
    (
      await db.query.damageReports.findFirst({
        where: eq(damageReports.id, validLoss.id),
      })
    )?.status,
    "PENDING",
  );
  await expect(
    admin.token,
    `/damage-reports/${validLoss.id}/review`,
    200,
    "POST",
    resolveLoss,
  );
  assert.deepEqual(await expect(holder.token, activePath, 200, "GET"), []);
  const lostCustody = await expect<HolderAssignment>(
    holder.token,
    newCustodyPath,
    200,
    "GET",
  );
  assert.ok(lostCustody.returnedAt);
  assert.equal(lostCustody.lossReportId, validLoss.id);
  assert.equal(lostCustody.custodyIncident?.status, "RESOLVED");
  assert.equal(
    (
      await db.query.maintenanceTasks.findFirst({
        where: eq(maintenanceTasks.id, existingTask.id),
      })
    )?.status,
    "CANCELLED",
  );
  assert.equal(
    (
      await db.query.assetReturns.findFirst({
        where: eq(assetReturns.id, pendingReturn.id),
      })
    )?.status,
    "CANCELLED",
  );
  assert.equal(
    (await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))
      ?.status,
    "LOST",
  );
  await expect(admin.token, "/damage-reports", 409, "POST", damage);
  await expect(admin.token, "/damage-reports", 409, "POST", loss);
  await expect(admin.token, "/maintenance-tasks", 400, "POST", plannedTask);
  console.log(
    "Verified single-site registration, department transfers, assignments, returns, maintenance, and incident handling.",
  );
} finally {
  if (assetId) {
    await db
      .delete(maintenanceTasks)
      .where(eq(maintenanceTasks.assetId, assetId));
    const assignments = db
      .select({ id: assetAssignments.id })
      .from(assetAssignments)
      .where(eq(assetAssignments.assetId, assetId));
    await db
      .delete(assetReturns)
      .where(inArray(assetReturns.assignmentId, assignments));
    await db
      .delete(assignmentReceipts)
      .where(inArray(assignmentReceipts.assignmentId, assignments));
    await db
      .delete(assetAssignments)
      .where(eq(assetAssignments.assetId, assetId));
    await db.delete(assetTransfers).where(eq(assetTransfers.assetId, assetId));
    await db.delete(damageReports).where(eq(damageReports.assetId, assetId));
    await db.delete(assets).where(eq(assets.id, assetId));
  }
  if (fulfillmentRequestId)
    await db
      .delete(assetRequests)
      .where(eq(assetRequests.id, fulfillmentRequestId));
  if (catalogRequestIds.length)
    await db
      .delete(assetRequests)
      .where(inArray(assetRequests.id, catalogRequestIds));
  if (registeredAssetIds.length)
    await db.delete(assets).where(inArray(assets.id, registeredAssetIds));
  if (catalogModelIds.length)
    await db
      .delete(assetModels)
      .where(inArray(assetModels.id, catalogModelIds));
  for (const id of catalogCategoryIds.reverse())
    await db.delete(assetCategories).where(eq(assetCategories.id, id));
  if (catalogDepartmentIds.length)
    await db
      .delete(departments)
      .where(inArray(departments.id, catalogDepartmentIds));
  if (legacyLocationId)
    await db.delete(locations).where(eq(locations.id, legacyLocationId));
  if (fixtureUsers.length)
    await db.delete(users).where(inArray(users.id, fixtureUsers));
}
process.exit(0);
