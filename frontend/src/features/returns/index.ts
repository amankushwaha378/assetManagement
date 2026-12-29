import { lazy } from "react";

// Pages
export const ReturnsPage = lazy(() => import("./pages/ReturnsPage"));

// Components
export { AssignmentReturnAction } from "./components/AssignmentReturnAction";
export { ReturnStatus } from "./lib/return-status";

// Status helpers
export { isOpen as isReturnOpen } from "./lib/return-status";

// Types
export type { ReturnRow } from "./lib/returns.types";
