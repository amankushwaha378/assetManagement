import { db } from "./index";
import {
  roles,
  departments,
  locations,
  users,
  userRoles,
  assetCategories,
  assetModels,
} from "./schema";
import { eq } from "drizzle-orm";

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

  // 2. Locations
  console.log("Seeding initial locations...");
  const defaultLocations = [
    { name: "Headquarters - Main Warehouse", address: "100 Tech Blvd", city: "New York" },
    { name: "Branch Office - Floor 3", address: "50 Innovation Way", city: "Chicago" },
    { name: "IT Repair Lab", address: "100 Tech Blvd, Room 102", city: "New York" },
  ];

  for (const loc of defaultLocations) {
    const existing = await db.query.locations.findFirst({
      where: eq(locations.name, loc.name),
    });
    if (!existing) {
      await db.insert(locations).values(loc);
    }
  }

  // 3. Departments
  console.log("Seeding initial departments...");
  const defaultDepartments = [
    { name: "Information Technology", description: "Core IT infrastructure and asset operations" },
    { name: "Engineering", description: "Software development and QA" },
    { name: "Human Resources", description: "People operations and recruitment" },
    { name: "Finance", description: "Accounting, payroll, and budget oversight" },
  ];

  for (const dept of defaultDepartments) {
    const existing = await db.query.departments.findFirst({
      where: eq(departments.name, dept.name),
    });
    if (!existing) {
      await db.insert(departments).values(dept);
    }
  }

  // 4. Default Admin User
  console.log("Seeding default administrator...");
  const adminEmail = "admin@assetmgmt.com";
  const existingAdmin = await db.query.users.findFirst({
    where: eq(users.email, adminEmail),
  });

  if (!existingAdmin) {
    const itDept = await db.query.departments.findFirst({
      where: eq(departments.name, "Information Technology"),
    });

    const passwordHash = await Bun.password.hash("Admin@123456", {
      algorithm: "argon2id",
    });

    const [newAdmin] = await db
      .insert(users)
      .values({
        firstName: "System",
        lastName: "Admin",
        email: adminEmail,
        passwordHash,
        departmentId: itDept?.id,
        isActive: true,
      })
      .returning();

    const adminRole = await db.query.roles.findFirst({
      where: eq(roles.name, "ADMIN"),
    });

    if (adminRole && newAdmin) {
      await db.insert(userRoles).values({
        userId: newAdmin.id,
        roleId: adminRole.id,
      });
    }
    console.log(`✅ Default admin created: ${adminEmail} / Admin@123456`);
  }

  // 5. Asset Categories Hierarchy
  console.log("Seeding initial category hierarchy...");
  let hardware = await db.query.assetCategories.findFirst({
    where: eq(assetCategories.name, "Hardware"),
  });
  if (!hardware) {
    [hardware] = await db
      .insert(assetCategories)
      .values({ name: "Hardware", description: "Physical computer equipment" })
      .returning();
  }

  let computers = await db.query.assetCategories.findFirst({
    where: eq(assetCategories.name, "Computers"),
  });
  if (!computers && hardware) {
    [computers] = await db
      .insert(assetCategories)
      .values({ name: "Computers", description: "Workstations and portable PCs", parentId: hardware.id })
      .returning();
  }

  let laptop = await db.query.assetCategories.findFirst({
    where: eq(assetCategories.name, "Laptop"),
  });
  if (!laptop && computers) {
    [laptop] = await db
      .insert(assetCategories)
      .values({ name: "Laptop", description: "Portable business laptops", parentId: computers.id })
      .returning();
  }

  // 6. Asset Models
  if (laptop) {
    const existingModel = await db.query.assetModels.findFirst({
      where: eq(assetModels.modelName, "Latitude 5450"),
    });
    if (!existingModel) {
      await db.insert(assetModels).values({
        categoryId: laptop.id,
        manufacturer: "Dell",
        modelName: "Latitude 5450",
        description: "14-inch Business Laptop, Intel Core i7, 16GB RAM",
      });
    }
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
