import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { recentActivityQuerySchema } from "./dashboard.schema";
import { dashboardService } from "./dashboard.service";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";

export const dashboardRoutes = new Hono();

// Organization-wide aggregates are available to operators.
dashboardRoutes.use("*", requireRole("ADMIN", "ASSET_MANAGER"));

// ==========================================
// DASHBOARD & ANALYTICS ENDPOINTS
// ==========================================

// GET /api/v1/dashboard/metrics
dashboardRoutes.get("/metrics", async (c) => {
  const metrics = await dashboardService.getMetrics();
  return sendSuccess(c, metrics);
});

// GET /api/v1/dashboard/department-allocation
dashboardRoutes.get("/department-allocation", async (c) => {
  const allocation = await dashboardService.getDepartmentAllocation();
  return sendSuccess(c, allocation);
});

// GET /api/v1/dashboard/workflow-queues
dashboardRoutes.get("/workflow-queues", async (c) => {
  const queues = await dashboardService.getWorkflowQueues();
  return sendSuccess(c, queues);
});

// GET /api/v1/dashboard/recent-activity
dashboardRoutes.get(
  "/recent-activity",
  zValidator("query", recentActivityQuerySchema),
  async (c) => {
    const { limit } = c.req.valid("query");
    const activity = await dashboardService.getRecentActivity(limit);
    return sendSuccess(c, activity);
  },
);
