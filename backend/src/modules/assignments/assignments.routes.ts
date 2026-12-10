import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
  createAssignmentSchema,
  listAssignmentsQuerySchema,
} from "./assignments.schema";
import { assignmentsService } from "./assignments.service";
import { authMiddleware } from "@/common/middlewares/auth.middleware";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";
import { receiptSignature, signatureMetadata } from "./receipts.routes";
import { openReceipt, resendReceipt, signReceipt } from "./receipts.service";

export const assignmentsRoutes = new Hono();

// Global auth
assignmentsRoutes.use("*", authMiddleware);

// ==========================================
// ASSET ASSIGNMENTS ROUTES
// ==========================================

// POST /api/v1/assignments (Admin & Asset Manager)
assignmentsRoutes.post(
  "/assignments",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createAssignmentSchema),
  async (c) => {
    c.header("Cache-Control", "no-store");
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const newAssignment = await assignmentsService.createAssignment(data, currentUser);
    return sendSuccess(c, newAssignment, "Asset assigned successfully", 201);
  }
);

// GET /api/v1/assignments (Data Scope: Admin/AM=ALL, Manager=TEAM, Employee=OWN)
assignmentsRoutes.get(
  "/assignments",
  zValidator("query", listAssignmentsQuerySchema),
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

    const result = await assignmentsService.listAssignments(query, currentUser, dataScope);
    return sendSuccess(c, result.assignments, undefined, 200, result.meta);
  }
);

// GET /api/v1/assignments/:id
assignmentsRoutes.get("/assignments/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const currentUser = c.get("user");
  const assignment = await assignmentsService.getAssignmentById(id, currentUser);
  return sendSuccess(c, assignment);
});

const receiptAssignmentParams = z.object({ id: z.coerce.number().int().positive().max(2147483647) });

assignmentsRoutes.post("/assignments/:id/receipt/resend", requireRole("ADMIN", "ASSET_MANAGER"), zValidator("param", receiptAssignmentParams), async (c) => {
  c.header("Cache-Control", "no-store");
  const receiptDelivery = await resendReceipt(c.req.valid("param").id, c.get("user").id);
  return sendSuccess(c, { receiptDelivery });
});

assignmentsRoutes.get("/assignments/:id/receipt", zValidator("param", receiptAssignmentParams), async (c) => {
  c.header("Cache-Control", "no-store");
  return sendSuccess(c, await openReceipt({ assignmentId: c.req.valid("param").id, userId: c.get("user").id }));
});

assignmentsRoutes.post("/assignments/:id/receipt/sign", zValidator("param", receiptAssignmentParams), zValidator("json", receiptSignature), async (c) => {
  c.header("Cache-Control", "no-store");
  const { name, revision } = c.req.valid("json");
  const access = { assignmentId: c.req.valid("param").id, userId: c.get("user").id };
  return sendSuccess(c, await signReceipt(access, { name, revision, ...signatureMetadata(c) }), "Receipt signed");
});

// POST /api/v1/assignments/:id/confirm-receipt (Assigned Employee or Admin)
assignmentsRoutes.post("/assignments/:id/confirm-receipt", async (c) => {
  const id = Number(c.req.param("id"));
  const currentUser = c.get("user");
  const confirmed = await assignmentsService.confirmReceipt(id, currentUser);
  return sendSuccess(c, confirmed, "Asset receipt confirmed successfully");
});
