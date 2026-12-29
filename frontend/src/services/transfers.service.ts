import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { AssetSummary } from "@/lib/asset-records";
import type { Named } from "@/shared/workflow-ui";
import type { CreateTransferValues } from "@/features/transfers/lib/transfers.schema";
import type { Transfer } from "@/features/transfers/lib/transfers.types";

export function getTransfers(signal: AbortSignal) {
  return loadRecords<Transfer>("/transfers", signal);
}

export function getTransferAssets(signal: AbortSignal) {
  return loadRecords<AssetSummary>("/assets", signal, { status: "AVAILABLE" });
}

export function getTransferDepartments(signal: AbortSignal) {
  return loadRecords<Named>("/departments", signal);
}

export function createTransfer(values: Omit<CreateTransferValues, "assetId" | "toDepartmentId"> & {
  assetId: string | number;
  toDepartmentId: string | number;
}) {
  return api<unknown>("/transfers", {
    method: "POST",
    body: { ...values, immediateComplete: false },
  });
}

export function confirmTransferReceipt(id: number) {
  return api<unknown>(`/transfers/${id}/complete`, { method: "POST" });
}

export function cancelTransfer(id: number) {
  return api<unknown>(`/transfers/${id}/cancel`, { method: "POST" });
}
