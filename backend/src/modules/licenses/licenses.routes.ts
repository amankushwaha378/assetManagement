import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { idParamSchema } from "@/common/schemas/id-param.schema";
import {
  createLicenseSchema,
  updateLicenseSchema,
  assignLicenseSeatSchema,
  listLicensesQuerySchema,
  licenseDetailQuerySchema,
} from "./licenses.schema";
import { licensesService } from "./licenses.service";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { AppError } from "@/common/types";
import { sendSuccess } from "@/common/utils/response.util";

export const licensesRoutes = new Hono();

// ==========================================
// SOFTWARE LICENSES ENDPOINTS
// ==========================================

// POST /api/v1/licenses (Admin & Asset Manager)
licensesRoutes.post(
  "/",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createLicenseSchema),
  async (c) => {
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const newLicense = await licensesService.createLicense(data, currentUser);
    return sendSuccess(
      c,
      newLicense,
      "Software license created successfully",
      201,
    );
  },
);

// GET /api/v1/licenses (All authenticated users - masked keys)
licensesRoutes.get(
  "/",
  zValidator("query", listLicensesQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const result = await licensesService.listLicenses(query);
    return sendSuccess(c, result.licenses, undefined, 200, result.meta);
  },
);

// GET /api/v1/licenses/my-licenses (Employee's assigned licenses)
licensesRoutes.get("/my-licenses", async (c) => {
  const currentUser = c.get("user");
  const myLicenses = await licensesService.getMyLicenses(currentUser);
  return sendSuccess(c, myLicenses);
});

// GET /api/v1/licenses/:id (Seat holders visible to Admins and Asset Managers)
licensesRoutes.get(
  "/:id",
  zValidator("param", idParamSchema),
  zValidator("query", licenseDetailQuerySchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const { includeRevoked } = c.req.valid("query");
    const canViewSeats = c
      .get("user")
      .roles.some((role) => role === "ADMIN" || role === "ASSET_MANAGER");
    if (includeRevoked && !canViewSeats) {
      throw new AppError("You are not authorized to view revoked seats", 403);
    }
    const license = await licensesService.getLicenseById(id, {
      includeRevoked,
      canViewSeats,
    });
    return sendSuccess(c, license);
  },
);

// PATCH /api/v1/licenses/:id (Admin & Asset Manager)
licensesRoutes.patch(
  "/:id",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  zValidator("json", updateLicenseSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const updated = await licensesService.updateLicense(id, data, currentUser);
    return sendSuccess(c, updated, "Software license updated successfully");
  },
);

// POST /api/v1/licenses/:id/reveal-key (Admin & Asset Manager only)
licensesRoutes.post(
  "/:id/reveal-key",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const currentUser = c.get("user");
    c.header("Cache-Control", "no-store");
    const revealed = await licensesService.revealLicenseKey(id, currentUser);
    return sendSuccess(c, revealed, "License key decrypted successfully");
  },
);

// POST /api/v1/licenses/:id/assign (Admin & Asset Manager)
licensesRoutes.post(
  "/:id/assign",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  zValidator("json", assignLicenseSeatSchema),
  async (c) => {
    const licenseId = c.req.valid("param").id;
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const assignment = await licensesService.assignSeat(
      licenseId,
      data,
      currentUser,
    );
    return sendSuccess(
      c,
      assignment,
      "License seat assigned successfully",
      201,
    );
  },
);

// POST /api/v1/licenses/assignments/:id/revoke (Admin & Asset Manager)
licensesRoutes.post(
  "/assignments/:id/revoke",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("param", idParamSchema),
  async (c) => {
    const assignmentId = c.req.valid("param").id;
    const currentUser = c.get("user");
    const revoked = await licensesService.revokeSeat(assignmentId, currentUser);
    return sendSuccess(c, revoked, "License seat revoked successfully");
  },
);
