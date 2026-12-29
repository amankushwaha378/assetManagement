import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { AssetSummary } from "@/lib/asset-records";
import type { Named } from "@/shared/workflow-ui";
import type {
  AssetRequest, CreateRequestInput, RequestDepartment, RequestDetails, RequestModel, ReviewDecision,
} from "@/features/requests/lib/requests.types";

export function getRequests(signal: AbortSignal) {
  return loadRecords<AssetRequest>("/requests", signal);
}

export function getApprovalQueue(signal: AbortSignal) {
  return loadRecords<AssetRequest>("/requests", signal, { reviewQueue: true });
}

export function getMyRequests(userId: number, signal: AbortSignal) {
  return loadRecords<AssetRequest>("/requests", signal, { requestedBy: String(userId) });
}

export function getRequestDetails(id: number, signal: AbortSignal) {
  return api<RequestDetails>(`/requests/${id}`, { signal });
}

export function getRequestCategories(signal: AbortSignal) {
  return loadRecords<Named>("/categories", signal);
}

export function getRequestModels(categoryId: string, signal: AbortSignal) {
  return loadRecords<RequestModel>("/models", signal, { categoryId });
}

export function getApprovalDepartments(signal: AbortSignal) {
  return loadRecords<RequestDepartment>("/departments", signal);
}

export function getFulfillmentAssets(params: { status: string; categoryId: string; modelId?: string }, signal: AbortSignal) {
  return loadRecords<AssetSummary>("/assets", signal, params);
}

export function createRequest(body: CreateRequestInput) {
  return api<unknown>("/requests", { method: "POST", body });
}

export function reviewRequest({ id, decision, remarks }: { id: number; decision: ReviewDecision; remarks?: string }) {
  return api<unknown>(`/requests/${id}/review`, { method: "POST", body: { decision, remarks } });
}

export function cancelRequest({ id, reason }: { id: number; reason: string }) {
  return api<unknown>(`/requests/${id}/cancel`, { method: "POST", body: { reason } });
}
