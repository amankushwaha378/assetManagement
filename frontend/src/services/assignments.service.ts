import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { AssetSummary } from "@/lib/asset-records";
import type {
  ApprovedRequest,
  AssignmentDetail,
  AssignmentEmployee,
  AssignmentRow,
  CreateAssignmentInput,
  Receipt,
  SignReceiptInput,
} from "@/features/assignments/lib/assignments.types";

export function getAssignments(signal: AbortSignal) {
  return loadRecords<AssignmentRow>("/assignments", signal);
}

export async function getAssignment(id: number, signal: AbortSignal) {
  const { data } = await api<AssignmentDetail>(`/assignments/${id}`, { signal });
  return data;
}

export function getAvailableAssets(signal: AbortSignal) {
  return loadRecords<AssetSummary>("/assets", signal, { status: "AVAILABLE" });
}

export function getActiveEmployees(signal: AbortSignal) {
  return loadRecords<AssignmentEmployee>("/users", signal, { isActive: true });
}

export function getApprovedRequests(signal: AbortSignal) {
  return loadRecords<ApprovedRequest>("/requests", signal, { status: "APPROVED" });
}

export function createAssignment(body: CreateAssignmentInput) {
  return api<unknown>("/assignments", { method: "POST", body });
}

export function confirmAssignmentReceipt(id: number) {
  return api<unknown>(`/assignments/${id}/confirm-receipt`, { method: "POST" });
}

export async function getAssignmentReceipt(
  id: number,
  token: string,
  signal: AbortSignal,
) {
  const { data } = token
    ? await api<Receipt>("/assignment-receipts/open", {
        method: "POST",
        body: { token },
        signal,
      })
    : await api<Receipt>(`/assignments/${id}/receipt`, { signal });
  return data;
}

export async function signAssignmentReceipt(
  id: number,
  token: string,
  values: SignReceiptInput,
) {
  const { data } = token
    ? await api<Receipt>("/assignment-receipts/sign", {
        method: "POST",
        body: { ...values, token },
      })
    : await api<Receipt>(`/assignments/${id}/receipt/sign`, {
        method: "POST",
        body: values,
      });
  return data;
}
