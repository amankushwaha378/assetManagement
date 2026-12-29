import { lazy } from "react";

// Pages
export const TransfersPage = lazy(() => import("./pages/TransfersPage"));

// Types
export type { Transfer } from "./lib/transfers.types";
