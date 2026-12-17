import { QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { clearPrivateQueries, sessionKey } from "@/features/auth/session";

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15_000 } },
  queryCache: new QueryCache({
    onError(error, query) {
      if (
        !(error instanceof ApiError) ||
        query.meta?.public ||
        query.queryKey[0] === sessionKey[0]
      )
        return;
      if (
        error.status === 403 &&
        (error.details as { code?: string } | undefined)?.code ===
          "PASSWORD_CHANGE_REQUIRED"
      ) {
        void queryClient.invalidateQueries({ queryKey: sessionKey });
      }
      if (error.status === 401) {
        queryClient.setQueryData(sessionKey, null);
        void clearPrivateQueries(queryClient);
      }
    },
  }),
});
