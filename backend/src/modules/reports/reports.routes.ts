import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { authMiddleware } from "@/common/middlewares/auth.middleware";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";
import { analyticsNameSchema, reportNameSchema, reportQuerySchema, reportScopeSchema } from "./reports.schema";
import { getAnalytics } from "./reports.analytics";
import { getReport, getReportOverview } from "./reports.service";

export const reportsRoutes = new Hono();

reportsRoutes.get("/reports/overview", authMiddleware, requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("query", reportScopeSchema),
  async (c) => sendSuccess(c, await getReportOverview(c.req.valid("query"))),
);

reportsRoutes.get("/reports/analytics/:view", authMiddleware, requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", analyticsNameSchema), zValidator("query", reportScopeSchema),
  async (c) => sendSuccess(c, await getAnalytics(c.req.valid("param").view, c.req.valid("query"))),
);

reportsRoutes.get("/reports/:report", authMiddleware, requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", reportNameSchema), zValidator("query", reportQuerySchema),
  async (c) => {
    const { report } = c.req.valid("param");
    const result = await getReport(report, c.req.valid("query"));
    return sendSuccess(c, result.rows, undefined, 200, result.meta);
  });
