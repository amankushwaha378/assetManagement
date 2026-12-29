import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TransferAction } from "@/features/transfers/lib/transfers.types";
import {
  cancelTransfer,
  confirmTransferReceipt,
  createTransfer,
  getTransferAssets,
  getTransferDepartments,
  getTransfers,
} from "@/services/transfers.service";

export function useTransfers() {
  return useQuery({
    queryKey: ["transfers", "workspace", undefined],
    queryFn: ({ signal }) => getTransfers(signal),
  });
}

export function useTransferOptions(open: boolean) {
  const available = useQuery({
    queryKey: ["assets", "workspace", { status: "AVAILABLE" }],
    queryFn: ({ signal }) => getTransferAssets(signal),
    enabled: open,
  });
  const departments = useQuery({
    queryKey: ["departments", "workspace", undefined],
    queryFn: ({ signal }) => getTransferDepartments(signal),
    enabled: open,
  });
  return { available, departments };
}

export function useCreateTransfer() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createTransfer,
    onSuccess: async () => {
      await client.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "session",
      });
    },
  });
}

export function useTransferConfirmation(action: TransferAction) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: action === "cancel" ? cancelTransfer : confirmTransferReceipt,
    onSuccess: async () => {
      await client.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "session",
      });
    },
  });
}
