import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { idParamSchema } from "@/common/schemas/id-param.schema";
import {
  createAssignmentSchema,
  listAssignmentsQuerySchema,
} from "./assignments.schema";
import { assignmentsService } from "./assignments.service";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { sendSuccess } from "@/common/utils/response.util";
import { receiptSignature, signatureMetadata } from "./receipts.routes";
import { openReceipt, signReceipt } from "./receipts.service";
import { publishReceiptPolicySchema } from "./receipt-policy.schema";
import {
  getReceiptPolicy,
  getReceiptPolicyVersion,
  listReceiptPolicyVersions,
  publishReceiptPolicy,
} from "./receipt-policy.service";

export const receiptPolicyRoutes = new Hono();
export const assignmentsRoutes = new Hono();

receiptPolicyRoutes.get("/receipt-policy", requireRole("ADMIN"), async (c) => {
  return sendSuccess(c, await getReceiptPolicy());
});

receiptPolicyRoutes.get(
  "/receipt-policy/versions",
  requireRole("ADMIN"),
  async (c) => {
    return sendSuccess(c, await listReceiptPolicyVersions());
  },
);

receiptPolicyRoutes.get(
  "/receipt-policy/versions/:id",
  requireRole("ADMIN"),
  zValidator("param", idParamSchema),
  async (c) => {
    return sendSuccess(
      c,
      await getReceiptPolicyVersion(c.req.valid("param").id),
    );
  },
);

receiptPolicyRoutes.put(
  "/receipt-policy",
  requireRole("ADMIN"),
  zValidator("json", publishReceiptPolicySchema),
  async (c) => {
    const policy = await publishReceiptPolicy(
      c.req.valid("json"),
      c.get("user").id,
    );
    return sendSuccess(c, policy);
  },
);

// ==========================================
// ASSET ASSIGNMENTS ROUTES
// ==========================================

// POST /api/v1/assignments (Admin & Asset Manager)
assignmentsRoutes.post(
  "/",
  requireRole("ADMIN", "ASSET_MANAGER"),
  zValidator("json", createAssignmentSchema),
  async (c) => {
    c.header("Cache-Control", "no-store");
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const newAssignment = await assignmentsService.createAssignment(
      data,
      currentUser,
    );
    return sendSuccess(c, newAssignment, "Asset assigned successfully", 201);
  },
);

// GET /api/v1/assignments (Data Scope: Admin/AM=ALL, Manager=TEAM, Employee=OWN)
assignmentsRoutes.get(
  "/",
  zValidator("query", listAssignmentsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const currentUser = c.get("user");

    const result = await assignmentsService.listAssignments(query, currentUser);
    return sendSuccess(c, result.assignments, undefined, 200, result.meta);
  },
);

// GET /api/v1/assignments/:id
assignmentsRoutes.get("/:id", zValidator("param", idParamSchema), async (c) => {
  const id = c.req.valid("param").id;
  const currentUser = c.get("user");
  const assignment = await assignmentsService.getAssignmentById(
    id,
    currentUser,
  );
  return sendSuccess(c, assignment);
});

assignmentsRoutes.get(
  "/:id/receipt",
  zValidator("param", idParamSchema),
  async (c) => {
    c.header("Cache-Control", "no-store");
    return sendSuccess(
      c,
      await openReceipt({
        assignmentId: c.req.valid("param").id,
        userId: c.get("user").id,
      }),
    );
  },
);

assignmentsRoutes.post(
  "/:id/receipt/sign",
  zValidator("param", idParamSchema),
  zValidator("json", receiptSignature),
  async (c) => {
    c.header("Cache-Control", "no-store");
    const { name, revision } = c.req.valid("json");
    const access = {
      assignmentId: c.req.valid("param").id,
      userId: c.get("user").id,
    };
    return sendSuccess(
      c,
      await signReceipt(access, { name, revision, ...signatureMetadata(c) }),
      "Receipt signed",
    );
  },
);

// POST /api/v1/assignments/:id/confirm-receipt (Assigned Employee or Admin)
assignmentsRoutes.post(
  "/:id/confirm-receipt",
  zValidator("param", idParamSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const currentUser = c.get("user");
    const confirmed = await assignmentsService.confirmReceipt(id, currentUser);
    return sendSuccess(c, confirmed, "Asset receipt confirmed successfully");
  },
);
