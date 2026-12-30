import { api } from "@/lib/api";
import type { AuditEvent } from "@/features/audit/lib/audit.types";
import type { AssetSummary } from "@/lib/asset-records";
import type { DashboardMetrics, DashboardQueues } from "@/features/dashboard/lib/dashboard.types";

export function getDashboardMetrics(signal: AbortSignal) {
  return api<DashboardMetrics>("/dashboard/metrics", { signal });
}

export function getDashboardActivity(signal: AbortSignal) {
  return api<AuditEvent[]>("/dashboard/recent-activity", {
    signal,
    params: { limit: 5 },
  });
}

export function getDashboardQueues(signal: AbortSignal) {
  return api<DashboardQueues>("/dashboard/workflow-queues", { signal });
}

export async function getDashboardApprovalCount(signal: AbortSignal) {
  const result = await api<{ id: number }[]>("/requests", {
    signal,
    params: { reviewQueue: true, status: "PENDING", limit: 1 },
  });
  return result.meta?.total ?? result.data.length;
}

export function searchDashboardAssets(term: string, signal: AbortSignal) {
  return api<AssetSummary[]>("/assets", {
    signal,
    params: { search: term, limit: 6 },
  });
}
