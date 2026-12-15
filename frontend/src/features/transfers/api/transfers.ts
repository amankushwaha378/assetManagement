import { useRecords, type AssetRef, type Named } from "@/shared/workflow-ui";
import type { Person } from "@/lib/record-format";

export interface Transfer {
  id: number; assetId: number; asset: AssetRef; status: "PENDING" | "COMPLETED" | "CANCELLED";
  fromDepartment: Named; toDepartment: Named; fromLocation: Named; toLocation: Named;
  initiatedBy: Person; receivedBy: Person | null; transferReason: string; createdAt: string; receivedAt: string | null;
}

interface CreateTransferValues {
  assetId: string;
  toDepartmentId: string;
  toLocationId: string;
  transferReason: string;
}

export function useTransfers() {
  return useRecords<Transfer>("/transfers");
}

export function createTransferRequest(values: CreateTransferValues) {
  return { endpoint: "/transfers", method: "POST", body: { ...values, immediateComplete: false } } as const;
}

export function transferActionPath(id: number, action: "cancel" | "complete") {
  return `/transfers/${id}/${action}`;
}
