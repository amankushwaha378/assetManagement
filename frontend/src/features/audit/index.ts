import { lazy } from "react";

// Pages
export const AuditLogsPage = lazy(() => import("./pages/AuditLogsPage"));

// Components
export { AuditEventDetails } from "./components/AuditEventDetails";

// Hooks
export { useAssetActivity } from "./hooks/useAudit";

// Formatting
export { assetModel } from "./lib/audit-format";

// Types
export type { AuditEvent } from "./lib/audit.types";
