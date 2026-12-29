import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getReturnsForAssignment } from "@/services/returns.service";
import type { SignReceiptInput } from "@/features/assignments/lib/assignments.types";
import {
  confirmAssignmentReceipt,
  createAssignment,
  getActiveEmployees,
  getApprovedRequests,
  getAssignment,
  getAssignmentReceipt,
  getAssignments,
  getAvailableAssets,
  signAssignmentReceipt,
} from "@/services/assignments.service";

export function useAssignments() {
  return useQuery({
    queryKey: ["assignments", "workspace", undefined],
    queryFn: ({ signal }) => getAssignments(signal),
  });
}

export function useAssignmentDetail(id: number | null) {
  return useQuery({
    queryKey: ["assignments", "detail", id],
    queryFn: id === null ? skipToken : ({ signal }) => getAssignment(id, signal),
  });
}

export function useAssignmentReturns(id: number | null, enabled: boolean) {
  return useQuery({
    queryKey: ["returns", "workspace", { assignmentId: String(id) }],
    queryFn: ({ signal }) => getReturnsForAssignment(id, signal),
    enabled,
  });
}

export function useAssignAssetOptions({
  open,
  hasAssignee,
  allowFulfillment,
}: {
  open: boolean;
  hasAssignee: boolean;
  allowFulfillment: boolean;
}) {
  const assets = useQuery({
    queryKey: ["assets", "workspace", { status: "AVAILABLE" }],
    queryFn: ({ signal }) => getAvailableAssets(signal),
    enabled: open,
  });
  const employees = useQuery({
    queryKey: ["users", "workspace", { isActive: true }],
    queryFn: ({ signal }) => getActiveEmployees(signal),
    enabled: open && !hasAssignee,
  });
  const requests = useQuery({
    queryKey: ["requests", "workspace", { status: "APPROVED" }],
    queryFn: ({ signal }) => getApprovedRequests(signal),
    enabled: open && allowFulfillment,
  });
  return { assets, employees, requests };
}

export function useCreateAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAssignment,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "session",
      });
    },
  });
}

export function useConfirmAssignmentReceipt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: confirmAssignmentReceipt,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "session",
      });
    },
  });
}

export function useAssignmentReceipt(id: number, token: string, enabled: boolean) {
  return useQuery({
    queryKey: ["assignment-receipt", token || id],
    enabled,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => getAssignmentReceipt(id, token, signal),
  });
}

export function useSignAssignmentReceipt(id: number, token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: SignReceiptInput) =>
      signAssignmentReceipt(id, token, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
