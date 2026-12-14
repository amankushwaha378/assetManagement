import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { idParamSchema } from "@/common/schemas/id-param.schema";
import {
  createDamageReportSchema,
  reviewDamageReportSchema,
  listDamageReportsQuerySchema,
} from "./damage.schema";
import { damageService } from "./damage.service";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";

export const damageRoutes = new Hono();

// ==========================================
// DAMAGE & LOSS REPORTS ENDPOINTS
// ==========================================

// POST /api/v1/damage-reports (Confirmed holder or inventory operator)
damageRoutes.post(
  "/",
  zValidator("json", createDamageReportSchema),
  async (c) => {
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const newReport = await damageService.createDamageReport(data, currentUser);
    return sendSuccess(c, newReport, "Damage report filed successfully", 201);
  }
);

// GET /api/v1/damage-reports (Scoped: Admin/AM=ALL, Manager=TEAM, Employee=OWN)
damageRoutes.get(
  "/",
  zValidator("query", listDamageReportsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const currentUser = c.get("user");

    const dataScope =
      currentUser.roles.includes("ADMIN") ||
      currentUser.roles.includes("ASSET_MANAGER")
        ? "ALL"
        : currentUser.roles.includes("MANAGER")
        ? "TEAM"
        : "OWN";

    const result = await damageService.listDamageReports(query, currentUser, dataScope);
    return sendSuccess(c, result.reports, undefined, 200, result.meta);
  }
);

// GET /api/v1/damage-reports/:id
damageRoutes.get("/:id", zValidator("param", idParamSchema), async (c) => {
  const id = c.req.valid("param").id;
  const currentUser = c.get("user");
  const report = await damageService.getDamageReportById(id, currentUser);
  return sendSuccess(c, report);
});

// POST /api/v1/damage-reports/:id/review (Admin & Asset Manager only)
damageRoutes.post(
  "/:id/review",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  zValidator("json", reviewDamageReportSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const updated = await damageService.reviewDamageReport(id, data, currentUser);
    return sendSuccess(c, updated, "Damage report reviewed successfully");
  }
);
