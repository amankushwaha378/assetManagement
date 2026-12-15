import type { RequestStatus } from "./requests";

export const statusInfo = {
  PENDING: { tone: "warning", context: "Awaiting manager review" },
  APPROVED: { tone: "info", context: "Awaiting fulfillment" },
  FULFILLED: { tone: "positive", context: "Asset assigned" },
  REJECTED: { tone: "danger", context: "Request declined in review" },
  CANCELLED: { tone: "neutral", context: "Request withdrawn" },
} as const;
export const statuses = Object.keys(statusInfo) as RequestStatus[];
