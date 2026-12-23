import { Hono } from "hono";
import { zValidator } from "@/common/middlewares/validation.middleware";
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from "./notifications.schema";
import { notificationsService } from "./notifications.service";
import { sendSuccess } from "@/common/utils/response.util";

export const notificationsRoutes = new Hono();

// ==========================================
// NOTIFICATIONS ENDPOINTS
// ==========================================

// GET /api/v1/notifications
notificationsRoutes.get(
  "/",
  zValidator("query", listNotificationsQuerySchema),
  async (c) => {
    const query = c.req.valid("query");
    const currentUser = c.get("user");
    const result = await notificationsService.listNotifications(
      query,
      currentUser,
    );
    return sendSuccess(c, result.notifications, undefined, 200, result.meta);
  },
);

// GET /api/v1/notifications/unread-count
notificationsRoutes.get("/unread-count", async (c) => {
  const currentUser = c.get("user");
  const result = await notificationsService.getUnreadCount(currentUser);
  return sendSuccess(c, result);
});

// PATCH /api/v1/notifications/read-all
// Note: Must be declared before /:id/read to prevent route shadowing
notificationsRoutes.patch("/read-all", async (c) => {
  const currentUser = c.get("user");
  const result = await notificationsService.markAllAsRead(currentUser);
  return sendSuccess(c, result, "All notifications marked as read");
});

// PATCH /api/v1/notifications/:id/read
notificationsRoutes.patch(
  "/:id/read",
  zValidator("param", notificationIdParamSchema),
  async (c) => {
    const { id } = c.req.valid("param");
    const currentUser = c.get("user");
    const updated = await notificationsService.markAsRead(id, currentUser);
    return sendSuccess(c, updated, "Notification marked as read");
  },
);
