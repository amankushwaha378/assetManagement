import { lazy } from "react";

// Pages
export const RequestsPage = lazy(() => import("./pages/RequestsPage"));
export const MyRequestsPage = lazy(() => import("./pages/MyRequestsPage"));

// Navigation
export { approvalsQueuePath } from "./lib/requests.format";
