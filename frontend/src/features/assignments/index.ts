import { lazy } from "react";

// Pages
export const AssignmentsPage = lazy(() => import("./pages/AssignmentsPage"));
export const SignReceiptPage = lazy(() => import("./pages/SignReceiptPage"));

// Components
export { AssignAssetDialog } from "./components/AssignAssetDialog";

// Hooks
export { useConfirmAssignmentReceipt, useCreateAssignment } from "./hooks/useAssignments";

// Types
export type { AssignmentReceiptSignature } from "./lib/assignments.types";
