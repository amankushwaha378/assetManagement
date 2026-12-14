import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { idParamSchema } from "@/common/schemas/id-param.schema";
import {
  initiateReturnSchema,
  inspectReturnSchema,
  listReturnsQuerySchema,
} from "./returns.schema";
import { returnsService } from "./returns.service";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";

export const returnsRoutes = new Hono();

// ==========================================
// ASSET RETURNS ROUTES
// ==========================================

// POST /api/v1/returns (Employee initiates return of their assigned asset)
returnsRoutes.post(
  "/",
  zValidator("json", initiateReturnSchema),
  async (c) => {
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const newReturn = await returnsService.initiateReturn(data, currentUser);
    return sendSuccess(c, newReturn, "Asset return initiated successfully", 201);
  }
);

// GET /api/v1/returns (Data Scope: Admin/AM=ALL, Manager=TEAM, Employee=OWN)
returnsRoutes.get(
  "/",
  zValidator("query", listReturnsQuerySchema),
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

    const result = await returnsService.listReturns(query, currentUser, dataScope);
    return sendSuccess(c, result.returns, undefined, 200, result.meta);
  }
);

// GET /api/v1/returns/:id
returnsRoutes.get("/:id", zValidator("param", idParamSchema), async (c) => {
  const id = c.req.valid("param").id;
  const currentUser = c.get("user");
  const record = await returnsService.getReturnById(id, currentUser);
  return sendSuccess(c, record);
});

// POST /api/v1/returns/:id/inspect (Asset Manager & Admin only: inspects and closes custody)
returnsRoutes.post("/:id/receive", requireRole("ADMIN", "ASSET_MANAGER"), zValidator("param", idParamSchema), async (c) => {
  const result = await returnsService.transitionReturn(c.req.valid("param").id, { status: "RECEIVED" }, c.get("user"));
  return sendSuccess(c, result, "Physical receipt confirmed");
});

returnsRoutes.post("/:id/cancel", requireRole("ADMIN", "ASSET_MANAGER"), zValidator("param", idParamSchema), async (c) => {
  const result = await returnsService.transitionReturn(c.req.valid("param").id, { status: "CANCELLED" }, c.get("user"));
  return sendSuccess(c, result, "Return cancelled");
});

returnsRoutes.post("/:id/inspection", requireRole("ADMIN", "ASSET_MANAGER"), zValidator("param", idParamSchema), zValidator("json", inspectReturnSchema), async (c) => {
  const result = await returnsService.transitionReturn(c.req.valid("param").id, { status: "INSPECTED", inspection: c.req.valid("json") }, c.get("user"));
  return sendSuccess(c, result, "Inspection saved");
});

returnsRoutes.post("/:id/complete", requireRole("ADMIN", "ASSET_MANAGER"), zValidator("param", idParamSchema), async (c) => {
  const result = await returnsService.inspectReturn(c.req.valid("param").id, undefined, c.get("user"));
  return sendSuccess(c, result, "Asset return completed successfully");
});

returnsRoutes.post(
  "/:id/inspect",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  zValidator("json", inspectReturnSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const result = await returnsService.inspectReturn(id, data, currentUser);
    return sendSuccess(c, result, "Asset return inspected and completed successfully");
  }
);
