import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import {
  assetIdParamSchema,
  listAssetAuditQuerySchema,
  listAuditEventsQuerySchema,
} from "./audit.schema";
import { auditService } from "./audit.service";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";

export const auditRoutes = new Hono();

// Audit endpoints are restricted to ADMIN and ASSET_MANAGER
auditRoutes.use("*", requireRole("ADMIN", "ASSET_MANAGER"));

// ==========================================
// AUDIT LOG & TIMELINE ENDPOINTS
// ==========================================

// GET /api/v1/audit/assets/:id (Asset Lifecycle Timeline)
auditRoutes.get(
  "/assets/:id",
  zValidator("param", assetIdParamSchema),
  zValidator("query", listAssetAuditQuerySchema),
  async (c) => {
    const { id } = c.req.valid("param");
    const query = c.req.valid("query");
    const result = await auditService.getAssetTimeline(id, query);
    return sendSuccess(
      c,
      { asset: result.asset, events: result.events },
      undefined,
      200,
      result.meta,
    );
  },
);

auditRoutes.get("/actors", async (c) =>
  sendSuccess(c, await auditService.listActors()),
);

// GET /api/v1/audit/events (Global Filterable Audit Log)
auditRoutes.get(
  "/events",
  zValidator("query", listAuditEventsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const result = await auditService.listAuditEvents(query);
    return sendSuccess(c, result.events, undefined, 200, result.meta);
  },
);
