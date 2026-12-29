import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useRecordMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      endpoint,
      method,
      body,
    }: {
      endpoint: string;
      method: "POST" | "PUT" | "PATCH" | "DELETE";
      body?: unknown;
    }) => api<unknown>(endpoint, { method, body }),
    onSuccess: async () => {
      await client.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== "session",
      });
    },
  });
}
