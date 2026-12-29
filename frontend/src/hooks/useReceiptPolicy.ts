import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import type { PolicyVersion, ReceiptPolicy } from "@/features/admin/asset-use-policy/lib/types";
import { getPolicyVersion, getPolicyVersions, publishPolicy } from "@/services/receipt-policy.service";

const versionsKey = ["admin", "receipt-policy", "versions"];

export function usePolicyVersions() {
  return useQuery({ queryKey: versionsKey, queryFn: ({ signal }) => getPolicyVersions(signal) });
}

export function usePolicyVersion(version: number | null | undefined) {
  return useQuery({
    queryKey: [...versionsKey, version],
    queryFn: version == null ? skipToken : ({ signal }) => getPolicyVersion(version, signal),
  });
}

export function usePublishPolicy(onPublished: (saved: ReceiptPolicy, expectedVersion: number) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: publishPolicy,
    onSuccess: async (saved, { expectedVersion }) => {
      await client.cancelQueries({ queryKey: versionsKey, exact: true });
      client.setQueryData([...versionsKey, saved.version], saved);
      client.setQueryData<PolicyVersion[]>(versionsKey, (cached) =>
        cached?.length && cached[0].version >= saved.version
          ? cached
          : [
              { version: saved.version, publishedAt: saved.publishedAt },
              ...(cached ?? []),
            ],
      );
      void client.invalidateQueries({ queryKey: versionsKey, exact: true });
      onPublished(saved, expectedVersion);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void client.refetchQueries({ queryKey: versionsKey, exact: true });
      }
    },
  });
}
