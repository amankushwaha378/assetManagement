import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { AssignmentReturnValues, InspectionInput, ReturnIntakeValues } from "@/features/returns/lib/returns.schema";
import type { ActiveAssignment, ReturnDetail, ReturnRow } from "@/features/returns/lib/returns.types";

export function getReturns(signal: AbortSignal) {
  return loadRecords<ReturnRow>("/returns", signal);
}

export function getReturnsForAssignment(assignmentId: number | null, signal: AbortSignal) {
  return loadRecords<Pick<ReturnRow, "id" | "status">>("/returns", signal, {
    assignmentId: String(assignmentId),
  });
}

export function getActiveAssignments(signal: AbortSignal) {
  return loadRecords<ActiveAssignment>("/assignments", signal, { activeOnly: true });
}

export async function getReturn(id: number, signal: AbortSignal) {
  const { data } = await api<ReturnDetail>(`/returns/${id}`, { signal });
  return data;
}

export function initiateReturn(body: ReturnIntakeValues | (AssignmentReturnValues & { assignmentId: number })) {
  return api<unknown>("/returns", { method: "POST", body: {
    ...body,
    expectedReturnDate: body.expectedReturnDate || undefined,
  } });
}

export function confirmPhysicalReceipt(id: number) {
  return api<unknown>(`/returns/${id}/receive`, { method: "POST" });
}

export function cancelReturn(id: number) {
  return api<unknown>(`/returns/${id}/cancel`, { method: "POST" });
}

export function completeReturn(id: number) {
  return api<unknown>(`/returns/${id}/complete`, { method: "POST" });
}

export function saveReturnInspection({ id, body }: { id: number; body: InspectionInput }) {
  return api<unknown>(`/returns/${id}/inspection`, { method: "POST", body });
}
