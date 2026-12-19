import { db } from "./index";
import { ensureInventorySite } from "./inventory-site";
import {
  roles,
  departments,
  users,
  userRoles,
  assetCategories,
  assetModels,
} from "./schema";
import { and, eq, isNull, or, sql } from "drizzle-orm";

export async function seed() {
  console.log("🌱 Starting database seeding...");

  // 1. Roles
  console.log("Seeding roles...");
  const defaultRoles = [
    { name: "ADMIN", description: "Overall system control and organization-wide visibility" },
    { name: "ASSET_MANAGER", description: "Manages inventory, assignments, returns, inspections, and repairs" },
    { name: "MANAGER", description: "Approves employee requests and monitors department assets" },
    { name: "EMPLOYEE", description: "Requests assets, views assigned assets, initiates returns, reports damage" },
    { name: "TECHNICIAN", description: "Handles repair and maintenance activities" },
  ];

  for (const role of defaultRoles) {
    const existing = await db.query.roles.findFirst({
      where: eq(roles.name, role.name),
    });
    if (!existing) {
      await db.insert(roles).values(role);
    }
  }

  // 2. Inventory site
  console.log("Seeding the inventory site...");
  await ensureInventorySite(db);

  // 3. Departments
  console.log("Seeding initial departments...");
  const defaultDepartments = [
    { name: "Information Technology", description: "Core IT infrastructure and asset operations" },
    { name: "Engineering", description: "Software development and QA" },
    { name: "Human Resources", description: "People operations and recruitment" },
    { name: "Finance", description: "Accounting, payroll, and budget oversight" },
  ];

  await db.insert(departments).values(defaultDepartments).onConflictDoNothing();

  // 4. Default Admin User
  console.log("Seeding default administrator...");
  const adminEmail = "admin@assetmgmt.com";
  const existingAdmin = await db.query.users.findFirst({
    where: or(eq(users.isSuperAdmin, true), eq(users.email, adminEmail)),
  });

  if (!existingAdmin) {
    const itDept = await db.query.departments.findFirst({
      where: sql`lower(btrim(${departments.name})) = 'information technology'`,
    });

    const passwordHash = await Bun.password.hash("Admin@123456", {
      algorithm: "argon2id",
    });

    await db.transaction(async (tx) => {
      const adminRole = await tx.query.roles.findFirst({ where: eq(roles.name, "ADMIN") });
      if (!adminRole) throw new Error("Administrator role not found");

      const [newAdmin] = await tx.insert(users).values({
        firstName: "System",
        lastName: "Admin",
        email: adminEmail,
        passwordHash,
        departmentId: itDept?.id,
        isActive: true,
        isSuperAdmin: true,
      }).returning({ id: users.id });
      if (!newAdmin) throw new Error("Could not create the Super Admin account");

      await tx.insert(userRoles).values({
        userId: newAdmin.id,
        roleId: adminRole.id,
      });
    });
    console.log(`✅ Default admin created: ${adminEmail} / Admin@123456`);
  }

  // 5. Asset Categories Hierarchy
  console.log("Seeding initial category hierarchy...");
  let hardware = await db.query.assetCategories.findFirst({
    where: and(isNull(assetCategories.parentId), sql`lower(btrim(${assetCategories.name})) = 'hardware'`),
  });
  if (!hardware) {
    [hardware] = await db
      .insert(assetCategories)
      .values({ name: "Hardware", description: "Physical computer equipment" })
      .returning();
  }

  let computers = hardware && await db.query.assetCategories.findFirst({
    where: and(eq(assetCategories.parentId, hardware.id), sql`lower(btrim(${assetCategories.name})) = 'computers'`),
  });
  if (!computers && hardware) {
    [computers] = await db
      .insert(assetCategories)
      .values({ name: "Computers", description: "Workstations and portable PCs", parentId: hardware.id })
      .returning();
  }

  let laptop = computers && await db.query.assetCategories.findFirst({
    where: and(eq(assetCategories.parentId, computers.id), sql`lower(btrim(${assetCategories.name})) = 'laptop'`),
  });
  if (!laptop && computers) {
    [laptop] = await db
      .insert(assetCategories)
      .values({ name: "Laptop", description: "Portable business laptops", parentId: computers.id })
      .returning();
  }

  // 6. Asset Models
  if (laptop) {
    await db.insert(assetModels).values({
      categoryId: laptop.id,
      manufacturer: "Dell",
      modelName: "Latitude 5450",
      description: "14-inch Business Laptop, Intel Core i7, 16GB RAM",
    }).onConflictDoNothing();
  }

  console.log("🎉 Database seeding completed successfully!");
}

if (import.meta.main) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Seeding failed:", err);
      process.exit(1);
    });
}
