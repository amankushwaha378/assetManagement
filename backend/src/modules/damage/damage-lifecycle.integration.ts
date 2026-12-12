import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { sign } from "hono/jwt";
import { todayDate } from "@/common/utils/calendar-date.util";

const databaseUrl = process.env.ASSETFLOW_TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("Set ASSETFLOW_TEST_DATABASE_URL to a migrated, seeded verification database.");
process.env.DATABASE_URL = databaseUrl;
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.LICENSE_ENCRYPTION_KEY = randomBytes(32).toString("hex");

const { app } = await import("@/app");
const { db } = await import("@/db");
const { assetAssignments, assetReturns, assets, damageReports, maintenanceTasks, userRoles, users } = await import("@/db/schema");
const roleRecords = await db.query.roles.findMany();
const model = await db.query.assetModels.findFirst();
const location = await db.query.locations.findFirst();
assert.ok(model && location, "Seed the verification database with asset models and locations");
const fixtureUsers: number[] = [];
const suffix = crypto.randomUUID();
let assetId: number | undefined;
type HolderAssignment = {
  hasOpenDamageReport: boolean;
  returnedAt: string | null;
  lossReportId: number | null;
  custodyIncident: null | {
    id: number; reportType: string; status: string;
    description: string; reviewNote: string | null; reviewedBy: { lastName: string } | null;
    maintenanceTasks: { id: number; status: string; completedAt: string | null; completionNotes: string | null }[];
  };
};

async function fixture(role: string, label: string) {
  const roleId = roleRecords.find(({ name }) => name === role)?.id;
  assert.ok(roleId, `Seed the ${role} role`);
  const [user] = await db.insert(users).values({
    email: `${label}-${suffix}@example.test`, firstName: "Test", lastName: label,
    passwordHash: await Bun.password.hash(randomBytes(24).toString("hex"), { algorithm: "argon2id" }),
  }).returning({ id: users.id });
  assert.ok(user);
  fixtureUsers.push(user.id);
  await db.insert(userRoles).values({ userId: user.id, roleId });
  const token = await sign({ userId: user.id, sessionVersion: 0, exp: Math.floor(Date.now() / 1000) + 300 }, process.env.JWT_SECRET!, "HS256");
  return { id: user.id, token };
}

function request(token: string, path: string, method: string, body?: object) {
  return app.request(`/api/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function expect<T = unknown>(token: string, path: string, status: number, method: string, body?: object) {
  const response = await request(token, path, method, body);
  const payload = await response.json() as { data: T; message?: string };
  assert.equal(response.status, status, `${method} ${path}: ${payload.message ?? ""}`);
  return payload.data;
}

try {
  const admin = await fixture("ADMIN", "admin");
  const holder = await fixture("EMPLOYEE", "holder");
  const outsider = await fixture("EMPLOYEE", "outsider");
  const technician = await fixture("TECHNICIAN", "technician");
  const replacement = await fixture("TECHNICIAN", "replacement");
  const [asset] = await db.insert(assets).values({
    assetTag: `INC-${suffix}`, serialNumber: suffix, modelId: model.id, locationId: location.id, status: "ASSIGNED",
  }).returning({ id: assets.id });
  assert.ok(asset);
  assetId = asset.id;
  const [assignment] = await db.insert(assetAssignments).values({
    assetId, assignedTo: holder.id, assignedBy: admin.id,
  }).returning({ id: assetAssignments.id });
  assert.ok(assignment);
  const assignmentId = assignment.id;
  const damage = { assetId, reportType: "DAMAGE", incidentDate: todayDate(), description: "Screen damaged in transit" };
  const loss = { ...damage, reportType: "LOSS" };

  await expect(holder.token, "/damage-reports", 409, "POST", damage);
  await expect(holder.token, "/damage-reports", 409, "POST", loss);
  await expect(outsider.token, "/damage-reports", 403, "POST", damage);
  assert.equal((await db.select().from(damageReports).where(eq(damageReports.assetId, assetId))).length, 0);

  await expect(holder.token, `/assignments/${assignmentId}/confirm-receipt`, 200, "POST");
  const preventiveDamage = { ...damage, maintenanceType: "PREVENTIVE" };
  const simultaneous = await Promise.all([holder.token, admin.token].map((token) =>
    request(token, "/damage-reports", "POST", preventiveDamage)));
  assert.deepEqual(simultaneous.map(({ status }) => status).sort(), [201, 409]);
  const created = await simultaneous.find(({ status }) => status === 201)!.json() as { data: { id: number; maintenanceType: string } };
  assert.equal(created.data.maintenanceType, "PREVENTIVE");
  await expect(holder.token, "/damage-reports", 409, "POST", loss);
  const assignmentPath = `/assignments/${assignmentId}`;
  const detail = await expect<HolderAssignment>(holder.token, assignmentPath, 200, "GET");
  assert.equal(detail.hasOpenDamageReport, true);
  assert.equal(detail.custodyIncident?.id, created.data.id);
  assert.equal(detail.custodyIncident?.status, "PENDING");
  assert.equal(detail.custodyIncident?.description, damage.description);
  assert.deepEqual(detail.custodyIncident?.maintenanceTasks, []);
  await expect(outsider.token, assignmentPath, 403, "GET");

  await expect(admin.token, `/damage-reports/${created.data.id}/review`, 200, "POST", {
    status: "RESOLVED", resolution: "Schedule diagnostics", createMaintenanceTask: true, technicianId: technician.id,
  });
  const task = await db.query.maintenanceTasks.findFirst({ where: eq(maintenanceTasks.damageReportId, created.data.id) });
  assert.ok(task);
  assert.equal(task.maintenanceType, "PREVENTIVE");
  await expect(admin.token, `/maintenance-tasks/${task.id}`, 200, "PATCH", { status: "IN_PROGRESS" });
  const inProgress = await expect<HolderAssignment>(holder.token, assignmentPath, 200, "GET");
  assert.equal(inProgress.custodyIncident?.maintenanceTasks[0]?.status, "IN_PROGRESS");
  assert.equal(inProgress.custodyIncident?.reviewNote, "Schedule diagnostics");
  assert.equal(inProgress.custodyIncident?.reviewedBy?.lastName, "admin");
  assert.ok(!Object.hasOwn(inProgress.custodyIncident!.maintenanceTasks[0]!, "cost"));
  await expect(holder.token, "/damage-reports", 409, "POST", damage);
  const reassigned = await expect<{ technicianId: number }>(admin.token, `/maintenance-tasks/${task.id}`, 200, "PATCH", {
    technicianId: replacement.id,
  });
  assert.equal(reassigned.technicianId, replacement.id);
  await expect(admin.token, `/maintenance-tasks/${task.id}`, 200, "PATCH", {
    status: "COMPLETED", completionNotes: "Repairs verified", resultingCondition: "GOOD",
  });
  const finished = await expect<HolderAssignment>(holder.token, assignmentPath, 200, "GET");
  assert.equal(finished.hasOpenDamageReport, false);
  assert.equal(finished.custodyIncident?.status, "RESOLVED");
  assert.equal(finished.custodyIncident?.maintenanceTasks[0]?.status, "COMPLETED");
  assert.ok(finished.custodyIncident?.maintenanceTasks[0]?.completedAt);
  assert.equal(finished.custodyIncident?.reviewNote, "Schedule diagnostics");
  assert.equal(finished.custodyIncident?.maintenanceTasks[0]?.completionNotes, "Repairs verified");
  await db.update(damageReports).set({
    resolution: `Resolved via Maintenance Task #${task.id}. Notes: Repairs verified`,
  }).where(eq(damageReports.id, created.data.id));
  const legacy = await expect<HolderAssignment>(holder.token, assignmentPath, 200, "GET");
  assert.equal(legacy.custodyIncident?.reviewNote, "Schedule diagnostics");

  const second = await expect<{ id: number; maintenanceType: string }>(admin.token, "/damage-reports", 201, "POST", damage);
  assert.equal(second.maintenanceType, "CORRECTIVE");
  const operatorReport = await expect<HolderAssignment>(holder.token, assignmentPath, 200, "GET");
  assert.equal(operatorReport.custodyIncident?.id, second.id);
  const returned = await expect<{ id: number }>(holder.token, "/returns", 201, "POST", {
    assignmentId, reason: "Return for inspection",
  });
  const [, competingReport] = await Promise.all([
    expect(admin.token, `/returns/${returned.id}/inspect`, 200, "POST", {
      inspectedCondition: "DAMAGED", outcome: "DAMAGE", inspectionNotes: "Matches already reported incident",
    }),
    request(holder.token, "/damage-reports", "POST", loss),
  ]);
  assert.ok([403, 409].includes(competingReport.status));
  assert.equal((await db.select().from(damageReports).where(eq(damageReports.assetId, assetId))).length, 2);
  const formerCustody = await expect<HolderAssignment>(holder.token, assignmentPath, 200, "GET");
  assert.equal(formerCustody.custodyIncident, null);
  await expect(holder.token, "/damage-reports", 403, "POST", loss);

  await expect(admin.token, `/damage-reports/${second.id}/review`, 200, "POST", {
    status: "RESOLVED", resolution: "Damage reviewed after return",
  });
  const [newCustody] = await db.insert(assetAssignments).values({
    assetId, assignedTo: holder.id, assignedBy: admin.id, receiptConfirmed: true,
  }).returning({ id: assetAssignments.id });
  assert.ok(newCustody);
  const newCustodyPath = `/assignments/${newCustody.id}`;
  const plannedTask = { assetId, maintenanceType: "PREVENTIVE", description: "Scheduled inspection", technicianId: technician.id };
  const existingTask = await expect<{ id: number }>(admin.token, "/maintenance-tasks", 201, "POST", plannedTask);
  const otherTask = await expect<{ id: number }>(admin.token, "/maintenance-tasks", 201, "POST", plannedTask);
  const pendingReturn = await expect<{ id: number }>(holder.token, "/returns", 201, "POST", {
    assignmentId: newCustody.id, reason: "Return scheduled before loss",
  });
  const rejectedLoss = await expect<{ id: number }>(holder.token, "/damage-reports", 201, "POST", loss);
  await expect(admin.token, `/damage-reports/${rejectedLoss.id}/review`, 200, "POST", {
    status: "REJECTED", resolution: "Asset located onsite",
  });
  assert.equal((await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))?.status, "UNDER_REPAIR");

  const validLoss = await expect<{ id: number }>(admin.token, "/damage-reports", 201, "POST", loss);
  const activePath = `/assignments?activeOnly=true&assetId=${assetId}`;
  const activeDuringReview = await expect<{ id: number }[]>(holder.token, activePath, 200, "GET");
  assert.deepEqual(activeDuringReview.map(({ id }) => id), [newCustody.id]);
  await expect(holder.token, "/damage-reports", 409, "POST", damage);
  await expect(admin.token, "/damage-reports", 409, "POST", loss);
  await expect(admin.token, "/maintenance-tasks", 400, "POST", plannedTask);
  await expect(admin.token, `/maintenance-tasks/${existingTask.id}`, 409, "PATCH", { status: "COMPLETED" });
  await expect(admin.token, `/maintenance-tasks/${otherTask.id}`, 200, "PATCH", { status: "CANCELLED" });
  assert.equal((await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))?.status, "LOST");
  await expect(admin.token, `/assets/${assetId}`, 409, "PUT", { status: "AVAILABLE" });
  await expect(admin.token, `/returns/${pendingReturn.id}/inspect`, 409, "POST", {
    inspectedCondition: "DAMAGED", outcome: "DAMAGE",
  });
  const resolveLoss = { status: "RESOLVED", resolution: "Loss confirmed after search" };
  await expect(admin.token, `/damage-reports/${validLoss.id}/review`, 409, "POST", { ...resolveLoss, createMaintenanceTask: true });
  assert.equal((await db.query.damageReports.findFirst({ where: eq(damageReports.id, validLoss.id) }))?.status, "PENDING");
  await expect(admin.token, `/damage-reports/${validLoss.id}/review`, 200, "POST", resolveLoss);
  assert.deepEqual(await expect(holder.token, activePath, 200, "GET"), []);
  const lostCustody = await expect<HolderAssignment>(holder.token, newCustodyPath, 200, "GET");
  assert.ok(lostCustody.returnedAt);
  assert.equal(lostCustody.lossReportId, validLoss.id);
  assert.equal(lostCustody.custodyIncident?.status, "RESOLVED");
  assert.equal((await db.query.maintenanceTasks.findFirst({ where: eq(maintenanceTasks.id, existingTask.id) }))?.status, "CANCELLED");
  assert.equal((await db.query.assetReturns.findFirst({ where: eq(assetReturns.id, pendingReturn.id) }))?.status, "CANCELLED");
  assert.equal((await db.query.assets.findFirst({ where: eq(assets.id, assetId) }))?.status, "LOST");
  await expect(admin.token, "/damage-reports", 409, "POST", damage);
  await expect(admin.token, "/damage-reports", 409, "POST", loss);
  await expect(admin.token, "/maintenance-tasks", 400, "POST", plannedTask);
  console.log("Verified the damage and loss lifecycle, including duplicate reports, maintenance gating, and custody closure.");
} finally {
  if (assetId) {
    await db.delete(maintenanceTasks).where(eq(maintenanceTasks.assetId, assetId));
    const assignments = db.select({ id: assetAssignments.id }).from(assetAssignments).where(eq(assetAssignments.assetId, assetId));
    await db.delete(assetReturns).where(inArray(assetReturns.assignmentId, assignments));
    await db.delete(assetAssignments).where(eq(assetAssignments.assetId, assetId));
    await db.delete(damageReports).where(eq(damageReports.assetId, assetId));
    await db.delete(assets).where(eq(assets.id, assetId));
  }
  if (fixtureUsers.length) await db.delete(users).where(inArray(users.id, fixtureUsers));
}
process.exit(0);
