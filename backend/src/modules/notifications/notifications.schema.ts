import { z } from "zod";

export const listNotificationsQuerySchema = z.object({
  sort: z.enum(["newest", "oldest"]).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  isRead: z
    .preprocess((val) => {
      if (typeof val === "string") {
        if (val.toLowerCase() === "true") return true;
        if (val.toLowerCase() === "false") return false;
      }
      return val;
    }, z.boolean())
    .optional(),
  type: z
    .enum([
      "REQUEST",
      "APPROVAL",
      "ASSIGNMENT",
      "RETURN",
      "DAMAGE",
      "MAINTENANCE",
      "TRANSFER",
      "REMINDER",
      "SYSTEM",
    ])
    .optional(),
});

export const notificationIdParamSchema = z.object({
  id: z.coerce
    .number()
    .int("Notification ID must be a positive integer")
    .positive("Notification ID must be a positive integer")
    .max(2_147_483_647),
});

export const createNotificationSchema = z.object({
  userId: z.coerce.number().int().positive("User ID is required"),
  title: z.string().min(1, "Title is required").max(255),
  message: z.string().min(1, "Message is required"),
  notificationType: z.enum([
    "REQUEST",
    "APPROVAL",
    "ASSIGNMENT",
    "RETURN",
    "DAMAGE",
    "MAINTENANCE",
    "TRANSFER",
    "REMINDER",
    "SYSTEM",
  ]),
});

export type ListNotificationsQuery = z.infer<
  typeof listNotificationsQuerySchema
>;
export type NotificationIdParam = z.infer<typeof notificationIdParamSchema>;
export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
