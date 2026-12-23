import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { idParamSchema } from "@/common/schemas/id-param.schema";
import {
  createTransferSchema,
  listTransfersQuerySchema,
} from "./transfers.schema";
import { transfersService } from "./transfers.service";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";

export const transfersRoutes = new Hono();

// ==========================================
// ASSET TRANSFERS ENDPOINTS
// ==========================================

// POST /api/v1/transfers (Admin & Asset Manager)
transfersRoutes.post(
  "/",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createTransferSchema),
  async (c) => {
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const newTransfer = await transfersService.createTransfer(
      data,
      currentUser,
    );
    return sendSuccess(
      c,
      newTransfer,
      "Asset transfer initiated successfully",
      201,
    );
  },
);

// GET /api/v1/transfers
transfersRoutes.get(
  "/",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("query", listTransfersQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const result = await transfersService.listTransfers(query);
    return sendSuccess(c, result.transfers, undefined, 200, result.meta);
  },
);

// GET /api/v1/transfers/:id
transfersRoutes.get(
  "/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const transfer = await transfersService.getTransferById(id);
    return sendSuccess(c, transfer);
  },
);

// POST /api/v1/transfers/:id/complete (Admin & Asset Manager)
transfersRoutes.post(
  "/:id/complete",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const currentUser = c.get("user");
    const completed = await transfersService.completeTransfer(id, currentUser);
    return sendSuccess(c, completed, "Asset transfer completed successfully");
  },
);

// POST /api/v1/transfers/:id/cancel (Admin & Asset Manager)
transfersRoutes.post(
  "/:id/cancel",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const currentUser = c.get("user");
    const cancelled = await transfersService.cancelTransfer(id, currentUser);
    return sendSuccess(c, cancelled, "Asset transfer cancelled successfully");
  },
);
