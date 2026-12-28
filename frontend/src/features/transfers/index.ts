import { lazy } from "react";

// Pages
export const TransfersPage = lazy(() => import("./pages/TransfersPage"));

// Hooks
export { useCreateTransfer } from "./hooks/useTransfers";

// Types
export type { Transfer } from "./lib/transfers.types";
