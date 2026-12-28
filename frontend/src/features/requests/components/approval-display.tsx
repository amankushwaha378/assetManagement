import { requestedModelName } from "../lib/requests.format";
import type { AssetRequest, RequestStatus } from "../lib/requests.types";
import { DashStatus } from "@/shared/stitch-status";
import { formatStatus } from "@/lib/record-format";

const tones = {
  PENDING: "warning",
  APPROVED: "info",
  FULFILLED: "positive",
  REJECTED: "danger",
  CANCELLED: "neutral",
} as const;

export const modelLabel = (row: AssetRequest) =>
  row.model ? requestedModelName(row.model) : "Any in category";
export const departmentLabel = (row: AssetRequest) =>
  row.requester.department?.name ?? "No department";

export function QueueStatus({ status }: { status: RequestStatus }) {
  return <DashStatus label={formatStatus(status)} tone={tones[status]} />;
}
