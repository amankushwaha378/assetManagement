import { formatStatus } from "@/lib/record-format";
import type { RequestStatus } from "./requests.types";

export const statusInfo = {
  PENDING: { tone: "warning", context: "Awaiting approval" },
  APPROVED: { tone: "info", context: "Awaiting fulfillment" },
  FULFILLED: { tone: "positive", context: "Asset assigned" },
  REJECTED: { tone: "danger", context: "Request declined in review" },
  CANCELLED: { tone: "neutral", context: "Request withdrawn" },
} as const;
export const statuses = Object.keys(statusInfo) as RequestStatus[];

export const personalStatusLabel = (status: RequestStatus) =>
  status === "PENDING" ? "Pending Approval" : formatStatus(status);
