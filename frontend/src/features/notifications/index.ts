import { lazy } from "react";

// Pages
export const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));

// Components
export { NotificationLink } from "./components/NotificationLink";

// Hooks
export { useNotificationSocket } from "./hooks/useNotificationSocket";
