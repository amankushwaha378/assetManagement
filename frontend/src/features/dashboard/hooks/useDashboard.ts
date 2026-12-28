import { useQuery } from "@tanstack/react-query";
import {
  getDashboardActivity,
  getDashboardApprovalCount,
  getDashboardMetrics,
  getDashboardQueues,
  searchDashboardAssets,
} from "../services/dashboard.service";

export function useDashboardMetrics(enabled = true) {
  return useQuery({
    queryKey: ["dashboard", "metrics"],
    queryFn: ({ signal }) => getDashboardMetrics(signal),
    enabled,
  });
}

export function useDashboardApprovals(userId: number, enabled: boolean) {
  return useQuery({
    queryKey: ["dashboard", "approvals", userId],
    queryFn: ({ signal }) => getDashboardApprovalCount(signal),
    enabled,
  });
}

export function useDashboardQueues() {
  return useQuery({
    queryKey: ["dashboard", "sidebar-queues"],
    queryFn: ({ signal }) => getDashboardQueues(signal),
  });
}

export function useDashboardActivity() {
  return useQuery({
    queryKey: ["dashboard", "recent-activity", 5],
    queryFn: ({ signal }) => getDashboardActivity(signal),
  });
}

export function useDashboardAssetSearch(term: string, open: boolean) {
  return useQuery({
    queryKey: ["assets", "dashboard-search", term],
    queryFn: ({ signal }) => searchDashboardAssets(term, signal),
    enabled: open && term.length > 0,
  });
}
