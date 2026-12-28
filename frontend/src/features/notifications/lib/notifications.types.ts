export type NotificationType =
  | "REQUEST"
  | "APPROVAL"
  | "ASSIGNMENT"
  | "RETURN"
  | "DAMAGE"
  | "MAINTENANCE"
  | "TRANSFER"
  | "REMINDER"
  | "SYSTEM";

export type ReadFilter = "all" | "unread" | "read";
export type TypeFilter = "ALL" | NotificationType;
export type StatusTone = "warning" | "info" | "positive" | "neutral" | "danger";

export interface NotificationRecord {
  id: number;
  userId: number;
  title: string;
  message: string;
  notificationType: NotificationType;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationFilters {
  sort: string;
  page: number;
  limit: number;
  isRead?: boolean;
  type?: NotificationType;
}
