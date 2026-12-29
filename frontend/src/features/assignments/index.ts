import { lazy } from "react";

// Pages
export const SignReceiptPage = lazy(() => import("./pages/SignReceiptPage"));

// Components
export { AssignAssetDialog } from "./components/AssignAssetDialog";

// Types
export type { AssignmentReceiptSignature } from "./lib/assignments.types";
