import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { env } from "@/config/env";
import { errorHandler } from "@/common/middlewares/error.middleware";
import { sendSuccess } from "@/common/utils/response.util";
import { swaggerUI } from "@hono/swagger-ui";
import { openApiSpec } from "@/config/openapi";

// Feature routes
import { authRoutes } from "@/modules/auth/auth.routes";
import { usersRoutes } from "@/modules/users/users.routes";
import { assetsRoutes } from "@/modules/assets/assets.routes";
import { requestsRoutes } from "@/modules/requests/requests.routes";
import { assignmentsRoutes } from "@/modules/assignments/assignments.routes";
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

// Mount Feature Routes
app.route("/api/v1/auth", authRoutes);
app.route("/api/v1", publicReceiptRoutes);
app.route("/api/v1", usersRoutes);
app.route("/api/v1", assetsRoutes);
app.route("/api/v1", requestsRoutes);
app.route("/api/v1", assignmentsRoutes);
app.route("/api/v1", returnsRoutes);
app.route("/api/v1", damageRoutes);
app.route("/api/v1", maintenanceRoutes);
app.route("/api/v1", transfersRoutes);
app.route("/api/v1", licensesRoutes);
app.route("/api/v1", notificationsRoutes);
app.route("/api/v1", dashboardRoutes);
app.route("/api/v1", reportsRoutes);
app.route("/api/v1", auditRoutes);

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
