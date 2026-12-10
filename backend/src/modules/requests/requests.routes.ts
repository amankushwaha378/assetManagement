import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  createRequestSchema,
  reviewRequestSchema,
  listRequestsQuerySchema,
} from "./requests.schema";
import { requestsService } from "./requests.service";
import { authMiddleware } from "@/common/middlewares/auth.middleware";
import { requireRole } from "@/common/middlewares/rbac.middleware";
import { AppError } from "@/common/types";
import { sendSuccess } from "@/common/utils/response.util";

export const requestsRoutes = new Hono();

// Global auth
requestsRoutes.use("*", authMiddleware);

// ==========================================
// ASSET REQUESTS ROUTES
// ==========================================

// POST /api/v1/requests (Any authenticated employee/user can request)
requestsRoutes.post(
  "/requests",
  zValidator("json", createRequestSchema),
  async (c) => {
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const newRequest = await requestsService.createRequest(data, currentUser);
    return sendSuccess(c, newRequest, "Asset request submitted successfully", 201);
  }
);

// GET /api/v1/requests (Data Scope: Admin/AM sees ALL, Manager sees TEAM, Employee sees OWN)
requestsRoutes.get(
  "/requests",
  zValidator("query", listRequestsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const currentUser = c.get("user");
    const isAdmin = currentUser.roles.includes("ADMIN");
    const isManager = currentUser.roles.includes("MANAGER");
    if (query.reviewQueue && !isAdmin && !isManager) {
      throw new AppError("Only managers and administrators can view the approvals queue", 403);
    }

    const dataScope =
      isAdmin || (!query.reviewQueue && currentUser.roles.includes("ASSET_MANAGER"))
        ? "ALL"
        : isManager
        ? "TEAM"
        : "OWN";

    const result = await requestsService.listRequests(query, currentUser, dataScope);
    return sendSuccess(c, result.requests, undefined, 200, result.meta);
  }
);

// GET /api/v1/requests/:id
requestsRoutes.get("/requests/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const currentUser = c.get("user");
  const request = await requestsService.getRequestById(id, currentUser);
  return sendSuccess(c, request);
});

// POST /api/v1/requests/:id/cancel
requestsRoutes.post("/requests/:id/cancel", async (c) => {
  const id = Number(c.req.param("id"));
  const currentUser = c.get("user");
  const cancelled = await requestsService.cancelRequest(id, currentUser);
  return sendSuccess(c, cancelled, "Asset request cancelled successfully");
});

// POST /api/v1/requests/:id/review (Manager & Admin only, self-approval prevented)
requestsRoutes.post(
  "/requests/:id/review",
  requireRole("MANAGER", "ADMIN"),
  zValidator("json", reviewRequestSchema),
  async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const currentUser = c.get("user");
    const result = await requestsService.reviewRequest(id, data, currentUser);
    return sendSuccess(
      c,
      result,
      `Request has been ${data.decision.toLowerCase()} successfully`
    );
  }
);
