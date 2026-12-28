import { lazy } from "react";

// Pages
export const DashboardPage = lazy(() => import("./pages/DashboardPage"));

// Hooks
export { useDashboardApprovals, useDashboardMetrics } from "./hooks/useDashboard";
