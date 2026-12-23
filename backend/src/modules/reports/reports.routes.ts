import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";
import {
  analyticsNameSchema,
  reportNameSchema,
  reportQuerySchema,
  reportScopeSchema,
} from "./reports.schema";
import { getAnalytics } from "./reports.analytics";
import { getReport, getReportOverview } from "./reports.service";

export const reportsRoutes = new Hono();

reportsRoutes.use("*", requireRole("ADMIN", "ASSET_MANAGER"));

reportsRoutes.get(
  "/overview",
  zValidator("query", reportScopeSchema),
  async (c) => sendSuccess(c, await getReportOverview(c.req.valid("query"))),
);

reportsRoutes.get(
  "/analytics/:view",
  zValidator("param", analyticsNameSchema),
  zValidator("query", reportScopeSchema),
  async (c) =>
    sendSuccess(
      c,
      await getAnalytics(c.req.valid("param").view, c.req.valid("query")),
    ),
);

reportsRoutes.get(
  "/:report",
  zValidator("param", reportNameSchema),
  zValidator("query", reportQuerySchema),
  async (c) => {
    const { report } = c.req.valid("param");
    const result = await getReport(report, c.req.valid("query"));
    return sendSuccess(c, result.rows, undefined, 200, result.meta);
  },
);
