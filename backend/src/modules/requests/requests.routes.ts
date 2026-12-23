import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import { idParamSchema } from "@/common/schemas/id-param.schema";
import {
  createRequestSchema,
  cancelRequestSchema,
  reviewRequestSchema,
  listRequestsQuerySchema,
} from "./requests.schema";
import { requestsService } from "./requests.service";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { AppError } from "@/common/types";
import { sendSuccess } from "@/common/utils/response.util";

export const requestsRoutes = new Hono();

// ==========================================
// ASSET REQUESTS ROUTES
// ==========================================

// POST /api/v1/requests (Any authenticated employee/user can request)
requestsRoutes.post("/", zValidator("json", createRequestSchema), async (c) => {
  const data = c.req.valid("json");
  const currentUser = c.get("user");
  const newRequest = await requestsService.createRequest(data, currentUser);
  return sendSuccess(
    c,
    newRequest,
    "Asset request submitted successfully",
    201,
  );
});

// GET /api/v1/requests (Data Scope: Admin/AM sees ALL, Manager sees TEAM, Employee sees OWN)
requestsRoutes.get(
  "/",
  zValidator("query", listRequestsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const currentUser = c.get("user");
    const isAdmin = currentUser.roles.includes("ADMIN");
    const isManager = currentUser.roles.includes("MANAGER");
    if (query.reviewQueue && !isAdmin && !isManager) {
      throw new AppError(
        "Only managers and administrators can view the approvals queue",
        403,
      );
    }

    const dataScope =
      isAdmin ||
      (!query.reviewQueue && currentUser.roles.includes("ASSET_MANAGER"))
        ? "ALL"
        : isManager
          ? "TEAM"
          : "OWN";

    const result = await requestsService.listRequests(
      query,
      currentUser,
      dataScope,
    );
    return sendSuccess(c, result.requests, undefined, 200, result.meta);
  },
);

// GET /api/v1/requests/:id
requestsRoutes.get("/:id", zValidator("param", idParamSchema), async (c) => {
  const id = c.req.valid("param").id;
  const currentUser = c.get("user");
  const request = await requestsService.getRequestById(id, currentUser);
  return sendSuccess(c, request);
});

// POST /api/v1/requests/:id/cancel
requestsRoutes.post(
  "/:id/cancel",
  zValidator("param", idParamSchema),
  zValidator("json", cancelRequestSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const cancelled = await requestsService.cancelRequest(
      id,
      data,
      currentUser,
    );
    return sendSuccess(c, cancelled, "Asset request cancelled successfully");
  },
);

// POST /api/v1/requests/:id/review (Manager or Admin; Admin may self-approve)
requestsRoutes.post(
  "/:id/review",
  requireRole("MANAGER", "ADMIN"),
  zValidator("param", idParamSchema),
  zValidator("json", reviewRequestSchema),
  async (c) => {
    const id = c.req.valid("param").id;
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const result = await requestsService.reviewRequest(id, data, currentUser);
    return sendSuccess(
      c,
      result,
      `Request has been ${data.decision.toLowerCase()} successfully`,
    );
  },
);
