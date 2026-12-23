import { db } from "@/db";
import { notifications } from "@/db/schema";
import { eq, and, asc, desc, count, sql } from "drizzle-orm";
import { AppError } from "@/common/types";
import type { AuthUser } from "@/common/types";
import { socketService } from "@/common/services/socket.service";
import type {
  ListNotificationsQuery,
  CreateNotificationInput,
} from "./notifications.schema";

export class NotificationsService {
  // ==========================================
  // LIST NOTIFICATIONS FOR CURRENT USER
  // ==========================================
  async listNotifications(
    query: ListNotificationsQuery,
    currentUser: AuthUser,
  ) {
    const page = query.page;
    const limit = query.limit;
    const offset = (page - 1) * limit;

    const conditions = [eq(notifications.userId, currentUser.id)];

    if (query.isRead !== undefined) {
      conditions.push(eq(notifications.isRead, query.isRead));
    }

    if (query.type) {
      conditions.push(eq(notifications.notificationType, query.type));
    }

    const whereClause = and(...conditions);

    // Query paginated rows
    const rows = await db
      .select()
      .from(notifications)
      .where(whereClause)
      .orderBy(
        ...(query.sort === "oldest"
          ? [asc(notifications.createdAt), asc(notifications.id)]
          : [desc(notifications.createdAt), desc(notifications.id)]),
      )
      .limit(limit)
      .offset(offset);

    // Total count for pagination metadata
    const [totalRes] = await db
      .select({ count: count() })
      .from(notifications)
      .where(whereClause);

    const total = Number(totalRes?.count || 0);
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      notifications: rows,
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  // ==========================================
  // UNREAD NOTIFICATIONS COUNT
  // ==========================================
  async getUnreadCount(currentUser: AuthUser) {
    const [res] = await db
      .select({ count: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, currentUser.id),
          eq(notifications.isRead, false),
        ),
      );

    return {
      unreadCount: Number(res?.count || 0),
    };
  }

  // ==========================================
  // MARK SINGLE NOTIFICATION AS READ
  // ==========================================
  async markAsRead(id: number, currentUser: AuthUser) {
    const existing = await db.query.notifications.findFirst({
      where: and(
        eq(notifications.id, id),
        eq(notifications.userId, currentUser.id),
      ),
    });

    if (!existing) {
      throw new AppError("Notification not found", 404);
    }

    if (existing.isRead) {
      return existing;
    }

    const [updated] = await db
      .update(notifications)
      .set({
        isRead: true,
        readAt: new Date(),
      })
      .where(eq(notifications.id, id))
      .returning();

    return updated;
  }

  // ==========================================
  // MARK ALL NOTIFICATIONS AS READ
  // ==========================================
  async markAllAsRead(currentUser: AuthUser) {
    const updated = await db
      .update(notifications)
      .set({
        isRead: true,
        readAt: new Date(),
      })
      .where(
        and(
          eq(notifications.userId, currentUser.id),
          eq(notifications.isRead, false),
        ),
      )
      .returning({ id: notifications.id });

    return {
      markedCount: updated.length,
    };
  }

  // ==========================================
  // CREATE SINGLE NOTIFICATION (SYSTEM / INTERNAL)
  // ==========================================
  async createNotification(input: CreateNotificationInput) {
    const [newNotification] = await db
      .insert(notifications)
      .values({
        userId: input.userId,
        title: input.title,
        message: input.message,
        notificationType: input.notificationType,
        isRead: false,
      })
      .returning();

    // Push real-time event to specific user's socket room
    socketService.emitToUser(input.userId, "new_notification", newNotification);

    return newNotification;
  }

  // ==========================================
  // CREATE BULK NOTIFICATIONS (E.G. WORKERS / ALERTS)
  // ==========================================
  async createBulkNotifications(inputs: CreateNotificationInput[]) {
    if (inputs.length === 0) return [];

    const createdRows = await db
      .insert(notifications)
      .values(
        inputs.map((inp) => ({
          userId: inp.userId,
          title: inp.title,
          message: inp.message,
          notificationType: inp.notificationType,
          isRead: false,
        })),
      )
      .returning();

    for (const notif of createdRows) {
      socketService.emitToUser(notif.userId, "new_notification", notif);
    }

    return createdRows;
  }
}

export const notificationsService = new NotificationsService();
