import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { AssignedAssetDetail, AssignedAssetRow } from "@/features/my-assets/lib/my-assets.types";

export function getMyAssets(userId: number, signal: AbortSignal) {
  return loadRecords<AssignedAssetRow>("/assignments", signal, { assignedTo: String(userId) });
}

export async function getMyAssetDetails(id: number, signal: AbortSignal) {
  const { data } = await api<AssignedAssetDetail>(`/assignments/${id}`, { signal });
  return data;
}
