import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { idParamSchema } from "@/common/schemas/id-param.schema";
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
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendError, sendSuccess } from "@/common/utils/response.util";

export const departmentsRoutes = new Hono();
export const rolesRoutes = new Hono();
export const usersRoutes = new Hono();

// ==========================================
// DEPARTMENTS ROUTES
// ==========================================

// GET /api/v1/departments
departmentsRoutes.get("/", async (c) => {
  const departments = await usersService.listDepartments();
  return sendSuccess(c, departments);
});

// GET /api/v1/departments/:id
departmentsRoutes.get("/:id", zValidator("param", idParamSchema), async (c) => {
  const id = c.req.valid("param").id;
  const department = await usersService.getDepartmentById(id);
  return sendSuccess(c, department);
});

// POST /api/v1/departments (Admin only)
departmentsRoutes.post(
  "/",
  requireRole("ADMIN"),
  zValidator("json", createDepartmentSchema),
  async (c) => {
    const data = c.req.valid("json");
    const newDept = await usersService.createDepartment(data);
    return sendSuccess(c, newDept, "Department created successfully", 201);
  },
);

// PUT /api/v1/departments/:id (Admin only)
departmentsRoutes.put(
  "/:id",
  requireRole("ADMIN"),
  zValidator("param", idParamSchema),
  zValidator("json", updateDepartmentSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const updated = await usersService.updateDepartment(id, data);
    return sendSuccess(c, updated, "Department updated successfully");
  },
);

departmentsRoutes.delete(
  "/:id",
  requireRole("ADMIN"),
  zValidator("param", idParamSchema),
  async (c) => {
    const deleted = await usersService.deleteDepartment(
      c.req.valid("param").id,
    );
    return sendSuccess(c, deleted, "Department removed");
  },
);

// ==========================================
// ROLES ROUTES
// ==========================================

// GET /api/v1/roles
rolesRoutes.get("/", async (c) => {
  const roles = await usersService.listRoles();
  return sendSuccess(c, roles);
});

rolesRoutes.get("/policy", requireRole("ADMIN"), async (c) => {
  return sendSuccess(c, await usersService.getRolePolicy());
});

// ==========================================
// USERS ROUTES
// ==========================================

// GET /api/v1/users (Scoped by role / data_scope: Admin sees ALL, Manager sees TEAM)
usersRoutes.get("/", zValidator("query", listUsersQuerySchema), async (c) => {
  const query = c.req.valid("query");
  const currentUser = c.get("user");

  // Managers see only their department team members; Admins and Asset Managers see ALL
 let dataScope: "ALL" | "TEAM" | "OWN";

if (
  currentUser.roles.includes("ADMIN") ||
  currentUser.roles.includes("ASSET_MANAGER")
) {
  dataScope = "ALL";
} else if (currentUser.roles.includes("MANAGER")) {
  dataScope = "TEAM";
} else {
  dataScope = "OWN";
}

  const result = await usersService.listUsers(query, currentUser, dataScope);
  return sendSuccess(c, result.users, undefined, 200, result.meta);
});

usersRoutes.get("/profile-access", requireRole("MANAGER"), async (c) =>
  sendSuccess(c, await usersService.listTeamProfileIds(c.get("user"))),
);

usersRoutes.get("/me", async (c) => {
  return sendSuccess(c, await usersService.getOwnProfile(c.get("user")));
});

usersRoutes.put("/me", zValidator("json", updateOwnProfileSchema), async (c) =>
  sendSuccess(
    c,
    await usersService.updateOwnProfile(c.get("user").id, c.req.valid("json")),
    "Profile updated",
  ),
);

// GET /api/v1/users/:id
usersRoutes.get(
  "/:id",
  requireRole("ADMIN", "ASSET_MANAGER", "MANAGER"),
  zValidator("param", idParamSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const user = await usersService.getUserById(id, c.get("user"));
    return sendSuccess(c, user);
  },
);

// POST /api/v1/users (Admin & Asset Manager)
usersRoutes.post(
  "/",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createUserSchema),
  async (c) => {
    const data = c.req.valid("json");
    const newUser = await usersService.createUser(data, c.get("user"));
    return sendSuccess(c, newUser, "User created successfully", 201);
  },
);

usersRoutes.post("/:id/reset-password", requireRole("ADMIN"), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0 || id > 2_147_483_647) {
    return sendError(c, "Invalid user ID", 400);
  }
  c.header("Cache-Control", "no-store");
  return sendSuccess(
    c,
    await usersService.resetPassword(id, c.get("user").id),
    "Temporary password created",
  );
});

// PUT /api/v1/users/:id (Admin only)
usersRoutes.put(
  "/:id",
  requireRole("ADMIN"),
  zValidator("param", idParamSchema),
  zValidator("json", updateUserSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const updated = await usersService.updateUser(id, data);
    return sendSuccess(c, updated, "User updated successfully");
  },
);

// PUT /api/v1/users/:id/roles (Admin only)
usersRoutes.put(
  "/:id/roles",
  requireRole("ADMIN"),
  zValidator("param", idParamSchema),
  zValidator("json", updateUserRolesSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const result = await usersService.updateUserRoles(id, data.roleIds);
    return sendSuccess(c, result, "User roles updated successfully");
  },
);
