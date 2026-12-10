import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  createMaintenanceTaskSchema,
  updateMaintenanceTaskSchema,
  listMaintenanceTasksQuerySchema,
} from "./maintenance.schema";
import { maintenanceService } from "./maintenance.service";
import { authMiddleware } from "@/common/middlewares/auth.middleware";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";

export const maintenanceRoutes = new Hono();

// Global auth
maintenanceRoutes.use("*", authMiddleware);

// ==========================================
// MAINTENANCE TASKS ENDPOINTS
// ==========================================

// POST /api/v1/maintenance-tasks (Admin & Asset Manager)
maintenanceRoutes.post(
  "/maintenance-tasks",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createMaintenanceTaskSchema),
  async (c) => {
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const newTask = await maintenanceService.createMaintenanceTask(data, currentUser);
    return sendSuccess(c, newTask, "Maintenance task created successfully", 201);
  }
);

// GET /api/v1/maintenance-tasks (Scoped)
maintenanceRoutes.get(
  "/maintenance-tasks",
  zValidator("query", listMaintenanceTasksQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const currentUser = c.get("user");

    const dataScope =
      currentUser.roles.includes("ADMIN") ||
      currentUser.roles.includes("ASSET_MANAGER")
        ? "ALL"
        : currentUser.roles.includes("TECHNICIAN")
        ? "ASSIGNED"
        : "OWN";

    const result = await maintenanceService.listMaintenanceTasks(query, currentUser, dataScope);
    return sendSuccess(c, result.tasks, undefined, 200, result.meta);
  }
);

// GET /api/v1/maintenance-tasks/:id
maintenanceRoutes.get("/maintenance-tasks/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const currentUser = c.get("user");
  const task = await maintenanceService.getMaintenanceTaskById(id, currentUser);
  return sendSuccess(c, task);
});

// PATCH /api/v1/maintenance-tasks/:id (execution and assignment authorized separately)
maintenanceRoutes.patch(
  "/maintenance-tasks/:id",
  requireRole("ADMIN", "ASSET_MANAGER", "TECHNICIAN"),
  zValidator("json", updateMaintenanceTaskSchema),
  async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const updated = await maintenanceService.updateMaintenanceTask(id, data, currentUser);
    return sendSuccess(c, updated, "Maintenance task updated successfully");
  }
);
