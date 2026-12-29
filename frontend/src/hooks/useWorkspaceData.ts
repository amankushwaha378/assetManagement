import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import type { User } from "@/features/auth/lib/auth.types";
import { canApproveRequests } from "@/features/auth/lib/permissions";
import { useDashboardApprovals, useDashboardMetrics } from "@/hooks/useDashboard";
import { assetDetailQuery } from "@/hooks/use-inventory";

export function useWorkspaceBadges(user: User, operator: boolean) {
  const userId = user.id;
  const approver = canApproveRequests(user);
  const metrics = useDashboardMetrics(operator);
  const approvals = useDashboardApprovals(userId, approver);
  const data = operator ? metrics.data?.data : undefined;
  return {
    "/assignments": data?.assignments.overdue,
    "/requests":
      (approver ? (approvals.data ?? 0) : 0) + (data?.requests.approved ?? 0),
  };
}

export function useWorkspaceAssetDetail(id: number | undefined) {
  return useQuery({
    ...assetDetailQuery(id === undefined ? "" : String(id)),
    enabled: id !== undefined,
  });
}

export function useWorkspaceSyncTime() {
  const cache = useQueryClient().getQueryCache();
  const subscribe = useCallback(
    (notify: () => void) => cache.subscribe(notify),
    [cache],
  );
  const readLatestSync = useCallback(
    () =>
      cache
        .getAll()
        .reduce(
          (latest, { state }) =>
            state.data == null ? latest : Math.max(latest, state.dataUpdatedAt),
          0,
        ),
    [cache],
  );
  return useSyncExternalStore(subscribe, readLatestSync);
}
