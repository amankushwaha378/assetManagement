import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { env } from "@/config/env";
import { authMiddleware } from "@/common/middlewares/auth.middleware";
import { errorHandler } from "@/common/middlewares/error.middleware";
import {
  limitByIp,
  limitProtectedRoute,
} from "@/common/middlewares/rate-limit.middleware";
import { sendSuccess } from "@/common/utils/response.util";
import { swaggerUI } from "@hono/swagger-ui";
import { openApiSpec } from "@/config/openapi";

// Feature routes
import { authRoutes } from "@/modules/auth/auth.routes";
import {
  departmentsRoutes,
  rolesRoutes,
  usersRoutes,
} from "@/modules/users/users.routes";
import {
  assetsRoutes,
  categoriesRoutes,
  locationsRoutes,
  modelsRoutes,
} from "@/modules/assets/assets.routes";
import { requestsRoutes } from "@/modules/requests/requests.routes";
import {
  assignmentsRoutes,
  receiptPolicyRoutes,
} from "@/modules/assignments/assignments.routes";
import { publicReceiptRoutes } from "@/modules/assignments/receipts.routes";
import { returnsRoutes } from "@/modules/returns/returns.routes";
import { damageRoutes } from "@/modules/damage/damage.routes";
import { maintenanceRoutes } from "@/modules/maintenance/maintenance.routes";
import { transfersRoutes } from "@/modules/transfers/transfers.routes";
import { licensesRoutes } from "@/modules/licenses/licenses.routes";
import { notificationsRoutes } from "@/modules/notifications/notifications.routes";
import { dashboardRoutes } from "@/modules/dashboard/dashboard.routes";
import { reportsRoutes } from "@/modules/reports/reports.routes";
import { auditRoutes } from "@/modules/audit/audit.routes";

export const app = new Hono();

// Global Middlewares
app.use("*", logger());
app.use(
  "*",
  cors({
    origin: [env.CLIENT_URL, "http://localhost:5173", "http://localhost:3000"],
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    exposeHeaders: ["Retry-After"],
  }),
);

// Global Error Handler
app.onError(errorHandler);

// Healthcheck Route
app.get("/api/health", (c) => {
  return sendSuccess(c, {
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// OpenAPI JSON & Swagger UI Documentation
app.get("/doc", (c) => c.json(openApiSpec));
app.get("/docs", swaggerUI({ url: "/doc" }));

// Mount public entry points before the authenticated API.
app.route("/api/v1/auth", authRoutes);
app.route("/api/v1/assignment-receipts", publicReceiptRoutes);

const protectedApi = new Hono();
protectedApi.use(
  "*",
  limitByIp({ limit: 1_200, windowSeconds: 60 }, "protected-api"),
);
protectedApi.use("*", authMiddleware);
protectedApi.use("*", limitProtectedRoute);
protectedApi.route("/departments", departmentsRoutes);
protectedApi.route("/roles", rolesRoutes);
protectedApi.route("/users", usersRoutes);
protectedApi.route("/locations", locationsRoutes);
protectedApi.route("/categories", categoriesRoutes);
protectedApi.route("/models", modelsRoutes);
protectedApi.route("/assets", assetsRoutes);
protectedApi.route("/requests", requestsRoutes);
protectedApi.route("/admin", receiptPolicyRoutes);
protectedApi.route("/assignments", assignmentsRoutes);
protectedApi.route("/returns", returnsRoutes);
protectedApi.route("/damage-reports", damageRoutes);
protectedApi.route("/maintenance-tasks", maintenanceRoutes);
protectedApi.route("/transfers", transfersRoutes);
protectedApi.route("/licenses", licensesRoutes);
protectedApi.route("/notifications", notificationsRoutes);
protectedApi.route("/dashboard", dashboardRoutes);
protectedApi.route("/reports", reportsRoutes);
protectedApi.route("/audit", auditRoutes);
app.route("/api/v1", protectedApi);

// 404 Handler
app.notFound((c) => {
  return c.json(
    {
      success: false,
      message: `Endpoint not found: [${c.req.method}] ${c.req.path}`,
    },
    404,
  );
});
