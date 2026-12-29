import { api } from "@/lib/api";
import type {
  NotificationFilters,
  NotificationRecord,
} from "@/features/notifications/lib/notifications.types";

export function getNotifications(
  filters: NotificationFilters,
  signal: AbortSignal,
) {
  return api<NotificationRecord[]>("/notifications", {
    params: { ...filters },
    signal,
  });
}

export function getUnreadCount(signal: AbortSignal) {
  return api<{ unreadCount: number }>("/notifications/unread-count", {
    signal,
  });
}

export function markNotificationRead(id: number) {
  return api<NotificationRecord>(`/notifications/${id}/read`, {
    method: "PATCH",
  });
}

export function markAllNotificationsRead() {
  return api<{ markedCount: number }>("/notifications/read-all", {
    method: "PATCH",
  });
}
