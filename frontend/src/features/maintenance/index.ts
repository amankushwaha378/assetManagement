import { lazy } from "react";

// Pages
export const MaintenancePage = lazy(() => import("./pages/MaintenancePage"));

// Components
export { ReportIncident } from "./components/ReportIncident";

// Types
export type { Report, Task } from "./lib/maintenance.types";
