import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AuditEvent } from "@/features/audit/api/audit";

export interface DashboardMetrics {
  assets: {
    totalCount: number;
    totalValuation: number;
    activeWarrantyCount: number;
    expiringWarrantyCount?: number;
    byStatus: Record<string, number>;
  };
  people?: { active: number };
  licenses: { totalLicenses: number; totalSeats: number; seatsUsed: number };
  assignments: { active: number; unconfirmed: number; overdue: number };
  requests: { total: number; pending: number; approved: number };
  maintenance: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
  };
}

export const dashboardMetrics = queryOptions({
  queryKey: ["dashboard", "metrics"],
  queryFn: ({ signal }) =>
    api<DashboardMetrics>("/dashboard/metrics", { signal }),
});

export const dashboardActivity = queryOptions({
  queryKey: ["dashboard", "recent-activity", 5],
  queryFn: ({ signal }) =>
    api<AuditEvent[]>("/dashboard/recent-activity", {
      signal,
      params: { limit: 5 },
    }),
});

export interface DashboardQueues {
  pendingReturns: number;
  pendingDamageReports: number;
  pendingTransfers: number;
}

export const dashboardQueues = queryOptions({
  queryKey: ["dashboard", "sidebar-queues"],
  queryFn: ({ signal }) =>
    api<DashboardQueues>("/dashboard/workflow-queues", { signal }),
});

export const dashboardApprovals = (userId: number, enabled: boolean) =>
  queryOptions({
    queryKey: ["dashboard", "approvals", userId],
    enabled,
    queryFn: async ({ signal }) => {
      const result = await api<{ id: number }[]>("/requests", {
        signal,
        params: { reviewQueue: true, status: "PENDING", limit: 1 },
      });
      return result.meta?.total ?? result.data.length;
    },
  });

export const shortDate = (date: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date.length === 10 ? `${date}T00:00:00` : date));
