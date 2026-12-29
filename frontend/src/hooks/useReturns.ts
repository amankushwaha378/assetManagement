import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReturnConfirmationAction } from "@/features/returns/lib/returns.types";
import {
  cancelReturn,
  completeReturn,
  confirmPhysicalReceipt,
  getActiveAssignments,
  getReturn,
  getReturns,
  initiateReturn,
  saveReturnInspection,
} from "@/services/returns.service";

export function useReturns() {
  return useQuery({
    queryKey: ["returns", "workspace", undefined],
    queryFn: ({ signal }) => getReturns(signal),
  });
}

export function useReturnDetail(id: number | null) {
  return useQuery({
    queryKey: ["returns", "detail", id],
    queryFn: id === null ? skipToken : ({ signal }) => getReturn(id, signal),
  });
}

export function useReturnAssignments(open: boolean) {
  return useQuery({
    queryKey: ["assignments", "workspace", { activeOnly: true }],
    queryFn: ({ signal }) => getActiveAssignments(signal),
    enabled: open,
  });
}

export function useInitiateReturn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: initiateReturn,
    onSuccess: async () => {
      await client.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "session",
      });
    },
  });
}

const confirmationRequests = {
  receive: confirmPhysicalReceipt,
  cancel: cancelReturn,
  complete: completeReturn,
};

export function useReturnConfirmation(action: ReturnConfirmationAction) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: confirmationRequests[action],
    onSuccess: async () => {
      await client.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "session",
      });
    },
  });
}

export function useSaveReturnInspection() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveReturnInspection,
    onSuccess: async () => {
      await client.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "session",
      });
    },
  });
}
