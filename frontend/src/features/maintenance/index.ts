import { lazy } from "react";

// Pages
export const MaintenancePage = lazy(() => import("./pages/MaintenancePage"));

// Components
export { ReportIncident } from "./components/ReportIncident";

// Hooks
export { useCreateMaintenanceTask } from "./hooks/useMaintenance";

// Types
export type { Report, Task } from "./lib/maintenance.types";
