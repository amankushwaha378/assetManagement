import { eq, like, sql } from "drizzle-orm";
import {
  encryptLicenseKey,
  generateKeyPreview,
} from "@/common/utils/crypto.util";
import { env } from "@/config/env";
import { demoAccountsEnabled } from "@/modules/auth/demo-accounts";
import { db } from "./index";
import { seed } from "./seed";
import { seedDemoAccounts } from "./seed-demo-accounts";
import { logStockSeed, seedStock } from "./seed-stock";
import {
  approvals,
  assetAssignments,
  assetCategories,
  assetHistory,
  assetModels,
  assetRequests,
  assetReturns,
  assets,
  assetTransfers,
  damageReports,
  departments,
  maintenanceTasks,
  notifications,
  roles,
  softwareAssignments,
  softwareLicenses,
  userRoles,
  users,
} from "./schema";

const prefix = "DEMO-AF-";
const day = 86_400_000;
const startedAt = Date.now();
const at = (days: number, minutes = 0) =>
  new Date(startedAt + days * day - minutes * 60_000);
const date = (days: number) => at(days).toISOString().slice(0, 10);
const tag = (index: number) => `${prefix}${String(index + 1).padStart(3, "0")}`;

function fixtureAt<T>(rows: readonly T[], index: number): T {
  const row = rows[index];
  if (row === undefined)
    throw new Error(`Demo fixture missing index ${index}.`);
  return row;
}

async function seedDemo() {
  const dbUrl = new URL(env.DATABASE_URL);
  if (
    env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(dbUrl.hostname)
  ) {
    throw new Error("Demo seeding requires a local development database.");
  }
  await seed();
  if (demoAccountsEnabled) await seedDemoAccounts();
  const passwordHash = await Bun.password.hash(crypto.randomUUID(), {
    algorithm: "argon2id",
  });

  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(780194221)`);
    const existing = await tx.query.assets.findFirst({
      where: like(assets.assetTag, `${prefix}%`),
      columns: { id: true },
    });
    if (existing) return false;

    const admin = await tx.query.users.findFirst({
      where: eq(users.email, "admin@assetmgmt.com"),
    });
    if (!admin) throw new Error("Base seed did not create an administrator.");

    const teams = await tx
      .insert(departments)
      .values([
        { name: "Demo Â· Product Engineering" },
        { name: "Demo Â· Business Operations" },
        { name: "Demo Â· Design Studio" },
        { name: "Demo Â· IT Service Desk" },
      ])
      .returning();
    const demoPeople = [
      ["Aarav", "Mehta", "EMPLOYEE", 0],
      ["Maya", "Rao", "EMPLOYEE", 2],
      ["Leena", "Shah", "EMPLOYEE", 1],
      ["Vikram", "Nair", "EMPLOYEE", 0],
      ["Riya", "Kapoor", "MANAGER", 0],
      ["Neel", "Iyer", "ASSET_MANAGER", 3],
      ["Ishaan", "Patel", "TECHNICIAN", 3],
      ["Anika", "Sen", "TECHNICIAN", 3],
    ] as const;
    const people = await tx
      .insert(users)
      .values(
        demoPeople.map(([firstName, lastName, , team]) => ({
          firstName,
          lastName,
          email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@assetflow.example`,
          departmentId: fixtureAt(teams, team).id,
          passwordHash,
        })),
      )
      .returning();
    const roleIds = new Map(
      (await tx.query.roles.findMany()).map((role) => [role.name, role.id]),
    );
    await tx.insert(userRoles).values(
      people.map((person, index) => {
        const roleId = roleIds.get(fixtureAt(demoPeople, index)[2]);
        if (!roleId) throw new Error("A required demo role is missing.");
        return { userId: person.id, roleId };
      }),
    );
    const manager = fixtureAt(people, 4),
      operator = fixtureAt(people, 5);
    await tx
      .update(departments)
      .set({ managerId: manager.id })
      .where(eq(departments.id, fixtureAt(teams, 0).id));

    const categories = await tx
      .insert(assetCategories)
      .values([
        { name: "Demo Â· Laptops" },
        { name: "Demo Â· Displays" },
        { name: "Demo Â· Mobile Devices" },
        { name: "Demo Â· Accessories" },
      ])
      .returning();
    const modelData = [
      ["Apple", "MacBook Pro 14", 0, "1799.00"],
      ["Dell", "Latitude 7450", 0, "1399.00"],
      ["Lenovo", "ThinkPad X1 Carbon", 0, "1599.00"],
      ["Dell", "UltraSharp U2723QE", 1, "529.00"],
      ["Samsung", "Galaxy S24", 2, "739.00"],
      ["CalDigit", "TS4 Thunderbolt Dock", 3, "379.00"],
      ["Logitech", "MX Keys S", 3, "109.00"],
      ["Apple", "iPad Air", 2, "649.00"],
    ] as const;
    const models = await tx
      .insert(assetModels)
      .values(
        modelData.map(([manufacturer, modelName, category]) => ({
          manufacturer,
          modelName,
          categoryId: fixtureAt(categories, category).id,
        })),
      )
      .returning();

    const statuses: NonNullable<typeof assets.$inferInsert.status>[] = [
      ...Array<"AVAILABLE">(9).fill("AVAILABLE"),
      ...Array<"ASSIGNED">(9).fill("ASSIGNED"),
      "UNDER_REPAIR",
      "UNDER_REPAIR",
      "UNDER_REPAIR",
      "AVAILABLE",
      "AVAILABLE",
      "RETIRED",
      "RETIRED",
      "LOST",
    ];
    const fleet = await tx
      .insert(assets)
      .values(
        statuses.map((status, index): typeof assets.$inferInsert => ({
          assetTag: tag(index),
          serialNumber: `DEMO-SN-${String(index + 1).padStart(4, "0")}`,
          modelId: fixtureAt(models, index % models.length).id,
          departmentId: fixtureAt(teams, index % teams.length).id,
          status,
          condition:
            status === "UNDER_REPAIR"
              ? "DAMAGED"
              : status === "RETIRED"
                ? "NON_FUNCTIONAL"
                : index % 5 === 0
                  ? "NEW"
                  : "GOOD",
          purchaseDate: date(-180 - index * 17),
          purchaseCost: fixtureAt(modelData, index % models.length)[3],
          warrantyExpiry: index % 7 === 0 ? date(-20) : date(25 + index * 19),
          createdBy: operator.id,
          createdAt: at(-180 - index),
        })),
      )
      .returning();

    const requestExamples = [
      [0, 0, "Laptop upgrade for the mobile build pipeline", "PENDING"],
      [2, 1, "External display for design reviews", "PENDING"],
      [0, 3, "Thunderbolt dock for a new workstation", "PENDING"],
      [0, 0, "Loaner laptop for an upcoming client workshop", "PENDING"],
      [0, 0, "Equipment kit for a new engineer", "APPROVED"],
      [0, 1, "Second display for the engineering desk", "APPROVED"],
      [0, 0, "Primary workstation for platform engineering", "FULFILLED"],
      [3, 3, "Spare keyboard for the hot desk", "REJECTED"],
    ] as const;
    const requests = await tx
      .insert(assetRequests)
      .values(
        requestExamples.map(([person, category, reason, status], index) => ({
          requestedBy: fixtureAt(people, person).id,
          categoryId: fixtureAt(categories, category).id,
          reason,
          status,
          createdAt: at(-2 - index),
        })),
      )
      .returning();
    await tx.insert(approvals).values(
      requests
        .slice(4)
        .map((request, index): typeof approvals.$inferInsert => ({
          requestId: request.id,
          approverId: manager.id,
          decision: index === 3 ? "REJECTED" : "APPROVED",
          remarks:
            index === 3
              ? "Spare equipment is already available at the desk."
              : "Approved for the next fulfillment run.",
          decidedAt: at(-1 - index),
        })),
    );

    const custody = await tx
      .insert(assetAssignments)
      .values(
        fleet
          .slice(9, 18)
          .map((asset, index): typeof assetAssignments.$inferInsert => ({
            assetId: asset.id,
            assignedTo: fixtureAt(people, index === 7 ? 0 : index % 4).id,
            assignedBy: operator.id,
            requestId: index === 7 ? fixtureAt(requests, 6).id : undefined,
            assignmentReason:
              index === 7 ? undefined : "Demo equipment allocation",
            assignedAt: at(-12 - index),
            expectedReturnDate: date(index < 2 ? -3 - index : 12 + index),
            receiptConfirmed: index > 1,
            receiptConfirmedAt: index > 1 ? at(-11 - index) : undefined,
          })),
      )
      .returning();
    await tx.insert(assetReturns).values(
      custody.slice(0, 3).map((assignment, index) => ({
        assignmentId: assignment.id,
        initiatedBy: assignment.assignedTo,
        reason: [
          "Loan period complete",
          "Equipment refresh",
          "Returning shared equipment",
        ][index],
        expectedReturnDate: date(index + 1),
        createdAt: at(0, 170 + index * 60),
      })),
    );

    const reports = await tx
      .insert(damageReports)
      .values([
        {
          assetId: fixtureAt(fleet, 18).id,
          reportedBy: fixtureAt(people, 1).id,
          reportType: "DAMAGE",
          description: "Display flickers after the device warms up.",
          incidentDate: date(-3),
          status: "UNDER_REVIEW",
          reviewedBy: operator.id,
        },
        {
          assetId: fixtureAt(fleet, 25).id,
          reportedBy: fixtureAt(people, 3).id,
          reportType: "LOSS",
          description: "Device was reported missing after a client visit.",
          incidentDate: date(-8),
          status: "RESOLVED",
          reviewedBy: operator.id,
          resolution: "Inventory reconciled and the device marked lost.",
        },
      ])
      .returning();
    const taskExamples = [
      {
        assetId: fixtureAt(fleet, 18).id,
        damageReportId: fixtureAt(reports, 0).id,
        description: "Replace the display cable",
        status: "IN_PROGRESS",
        startedAt: at(-1),
      },
      {
        assetId: fixtureAt(fleet, 19).id,
        description: "Battery diagnostics and replacement",
        status: "PENDING",
      },
      {
        assetId: fixtureAt(fleet, 20).id,
        description: "Clean and replace the cooling fan",
        status: "PENDING",
      },
      {
        assetId: fixtureAt(fleet, 2).id,
        description: "Firmware update and final inspection",
        status: "COMPLETED",
        startedAt: at(-6),
        completedAt: at(-4),
      },
    ] as const;
    await tx.insert(maintenanceTasks).values(
      taskExamples.map((task, index): typeof maintenanceTasks.$inferInsert => ({
        ...task,
        assignedBy: operator.id,
        technicianId: fixtureAt(people, 6 + (index % 2)).id,
        maintenanceType: index === 3 ? "PREVENTIVE" : "CORRECTIVE",
        createdAt: at(-2 - index),
      })),
    );
    const transferExamples = [
      {
        asset: fixtureAt(fleet, 21),
        destination: fixtureAt(teams, 2),
        reason: "Replenish the design equipment pool",
      },
      {
        asset: fixtureAt(fleet, 22),
        destination: fixtureAt(teams, 3),
        reason: "Allocate stock to the IT service desk",
      },
    ];
    await tx.insert(assetTransfers).values(
      transferExamples.map(({ asset, destination, reason }, index) => {
        if (asset.departmentId === null || asset.departmentId === destination.id)
          throw new Error(`Invalid transfer departments for ${asset.assetTag}.`);

        return {
          assetId: asset.id,
          fromDepartmentId: asset.departmentId,
          toDepartmentId: destination.id,
          initiatedBy: operator.id,
          transferReason: reason,
          createdAt: at(-1 - index),
        };
      }),
    );

    const licenseData = [
      ["Figma Organization", "Figma", 25],
      ["Adobe Creative Cloud", "Adobe", 12],
      ["JetBrains All Products Pack", "JetBrains", 16],
    ] as const;
    const licenses = await tx
      .insert(softwareLicenses)
      .values(
        licenseData.map(([name, vendor, totalSeats], index) => {
          const key = `DEMO-NONREDEEMABLE-${String(index + 1).padStart(4, "0")}`;
          return {
            name: `Demo Â· ${name}`,
            vendor,
            totalSeats,
            seatsUsed: 2,
            encryptedLicenseKey: encryptLicenseKey(key),
            licenseKeyPreview: generateKeyPreview(key),
            purchaseDate: date(-75),
            expiryDate: date(290 - index * 60),
            cost: "1200.00",
          };
        }),
      )
      .returning();
    await tx.insert(softwareAssignments).values(
      licenses.flatMap((license, index) =>
        [0, 1].map((seat) => ({
          softwareLicenseId: license.id,
          assignedTo: fixtureAt(people, (index + seat) % 4).id,
          assignedBy: operator.id,
          assignedAt: at(-12),
        })),
      ),
    );

    await tx
      .insert(assetHistory)
      .values([
        ...fleet.map((asset) => ({
          assetId: asset.id,
          actorId: operator.id,
          eventType: "CREATED" as const,
          description: `${asset.assetTag} registered in demo inventory.`,
          createdAt: asset.createdAt,
        })),
        ...custody.map((assignment, index) => ({
          assetId: assignment.assetId,
          actorId: operator.id,
          eventType: "ASSIGNED" as const,
          description: `Issued to ${fixtureAt(people, index === 7 ? 0 : index % 4).firstName} ${fixtureAt(people, index === 7 ? 0 : index % 4).lastName}.`,
          createdAt: assignment.assignedAt,
        })),
        {
          assetId: fixtureAt(fleet, 9).id,
          actorId: fixtureAt(people, 0).id,
          eventType: "STATUS_CHANGED",
          description: "Asset return requested.",
          createdAt: at(0, 30),
        },
        {
          assetId: fixtureAt(fleet, 18).id,
          actorId: fixtureAt(people, 6).id,
          eventType: "DAMAGED",
          description: "Display fault logged. Repair is in progress.",
          createdAt: at(0, 70),
        },
        {
          assetId: fixtureAt(fleet, 2).id,
          actorId: fixtureAt(people, 7).id,
          eventType: "REPAIRED",
          description: "Firmware update and final inspection complete.",
          createdAt: at(0, 120),
        },
        {
          assetId: fixtureAt(fleet, 25).id,
          actorId: operator.id,
          eventType: "REPORTED_LOST",
          description: "Device marked lost after inventory reconciliation.",
          createdAt: at(-1),
        },
        {
          assetId: fixtureAt(fleet, 23).id,
          actorId: operator.id,
          eventType: "RETIRED",
          description: "Device retired after secure decommissioning.",
          createdAt: at(-2),
        },
      ]);
    await tx.insert(notifications).values([
      {
        userId: admin.id,
        title: "Equipment requests awaiting approval",
        message: "Four demo requests are ready for review.",
        notificationType: "REQUEST",
        createdAt: at(0, 15),
      },
      {
        userId: admin.id,
        title: "Return inspection needed",
        message: `${tag(9)} is awaiting return inspection.`,
        notificationType: "RETURN",
        createdAt: at(0, 45),
      },
      {
        userId: admin.id,
        title: "Warranty reminder",
        message: "Check upcoming warranty dates for the demo fleet.",
        notificationType: "REMINDER",
        createdAt: at(-1),
      },
    ]);
    return true;
  });

  console.log(
    created
      ? "Demo seed inserted 26 assets, 8 users, 8 requests, 9 assignments, 3 returns, 4 maintenance tasks, 2 transfers, and 3 licenses."
      : "Demo fixtures already exist.",
  );
  logStockSeed(await seedStock());
}

if (import.meta.main) {
  seedDemo()
    .then(() => process.exit(0))
    .catch((error: unknown) => {
      const cause = error instanceof Error ? error.cause : undefined;
      const connection =
        cause && typeof cause === "object" && "code" in cause
          ? String(cause.code)
          : undefined;
      console.error(
        "Demo seed failed.",
        connection ??
          (error instanceof Error
            ? error.message.split("\n")[0]
            : "Unknown error"),
      );
      process.exit(1);
    });
}
