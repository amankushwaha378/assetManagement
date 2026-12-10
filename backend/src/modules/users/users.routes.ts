import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  createDepartmentSchema,
  updateDepartmentSchema,
  createUserSchema,
  updateUserSchema,
  updateUserRolesSchema,
  updateOwnProfileSchema,
  listUsersQuerySchema,
} from "./users.schema";
import { usersService } from "./users.service";
import { authMiddleware } from "@/common/middlewares/auth.middleware";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendError, sendSuccess } from "@/common/utils/response.util";

export const usersRoutes = new Hono();

// Apply auth globally to all user/department routes
usersRoutes.use("*", authMiddleware);

// ==========================================
// DEPARTMENTS ROUTES
// ==========================================

// GET /api/v1/departments
usersRoutes.get("/departments", async (c) => {
  const departments = await usersService.listDepartments();
  return sendSuccess(c, departments);
});

// GET /api/v1/departments/:id
usersRoutes.get("/departments/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const department = await usersService.getDepartmentById(id);
  return sendSuccess(c, department);
});

// POST /api/v1/departments (Admin only)
usersRoutes.post(
  "/departments",
  requireRole("ADMIN"),
  zValidator("json", createDepartmentSchema),
  async (c) => {
    const data = c.req.valid("json");
    const newDept = await usersService.createDepartment(data);
    return sendSuccess(c, newDept, "Department created successfully", 201);
  }
);

// PUT /api/v1/departments/:id (Admin only)
usersRoutes.put(
  "/departments/:id",
  requireRole("ADMIN"),
  zValidator("json", updateDepartmentSchema),
  async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const updated = await usersService.updateDepartment(id, data);
    return sendSuccess(c, updated, "Department updated successfully");
  }
);

// ==========================================
// ROLES ROUTES
// ==========================================

// GET /api/v1/roles
usersRoutes.get("/roles", async (c) => {
  const roles = await usersService.listRoles();
  return sendSuccess(c, roles);
});

usersRoutes.get("/roles/policy", requireRole("ADMIN"), async (c) => {
  return sendSuccess(c, await usersService.getRolePolicy());
});

// ==========================================
// USERS ROUTES
// ==========================================

// GET /api/v1/users (Scoped by role / data_scope: Admin sees ALL, Manager sees TEAM)
usersRoutes.get(
  "/users",
  zValidator("query", listUsersQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const currentUser = c.get("user");

    // Managers see only their department team members; Admins and Asset Managers see ALL
    const dataScope = currentUser.roles.includes("ADMIN") || currentUser.roles.includes("ASSET_MANAGER")
      ? "ALL"
      : currentUser.roles.includes("MANAGER")
      ? "TEAM"
      : "OWN";

    const result = await usersService.listUsers(query, currentUser, dataScope);
    return sendSuccess(c, result.users, undefined, 200, result.meta);
  }
);

usersRoutes.get("/users/profile-access", requireRole("MANAGER"), async (c) =>
  sendSuccess(c, await usersService.listTeamProfileIds(c.get("user")))
);

usersRoutes.get("/users/me", async (c) => {
  return sendSuccess(c, await usersService.getOwnProfile(c.get("user")));
});

usersRoutes.put("/users/me", zValidator("json", updateOwnProfileSchema), async (c) =>
  sendSuccess(c, await usersService.updateOwnProfile(c.get("user").id, c.req.valid("json")), "Profile updated"),
);

// GET /api/v1/users/:id
usersRoutes.get("/users/:id", requireRole("ADMIN", "ASSET_MANAGER", "MANAGER"), async (c) => {
  const id = Number(c.req.param("id"));
  const user = await usersService.getUserById(id, c.get("user"));
  return sendSuccess(c, user);
});

// POST /api/v1/users (Admin & Asset Manager)
usersRoutes.post(
  "/users",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createUserSchema, (result, c) => {
    if (!result.success) return sendError(c, result.error.issues[0]?.message ?? "Invalid user details", 400);
  }),
  async (c) => {
    const data = c.req.valid("json");
    const newUser = await usersService.createUser(data, c.get("user"));
    return sendSuccess(c, newUser, "User created successfully", 201);
  }
);

usersRoutes.post("/users/:id/reset-password", requireRole("ADMIN"), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0 || id > 2_147_483_647) {
    return sendError(c, "Invalid user ID", 400);
  }
  c.header("Cache-Control", "no-store");
  return sendSuccess(c, await usersService.resetPassword(id, c.get("user").id), "Temporary password created");
});

// PUT /api/v1/users/:id (Admin only)
usersRoutes.put(
  "/users/:id",
  requireRole("ADMIN"),
  zValidator("json", updateUserSchema),
  async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const updated = await usersService.updateUser(id, data);
    return sendSuccess(c, updated, "User updated successfully");
  }
);

// PUT /api/v1/users/:id/roles (Admin only)
usersRoutes.put(
  "/users/:id/roles",
  requireRole("ADMIN"),
  zValidator("json", updateUserRolesSchema),
  async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const result = await usersService.updateUserRoles(id, data.roleIds);
    return sendSuccess(c, result, "User roles updated successfully");
  }
);
