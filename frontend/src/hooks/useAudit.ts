import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { AuditFilters } from "@/features/audit/lib/audit.types";
import { getAssetActivity, getAuditActors, getAuditEvents } from "@/services/audit.service";

export function useAuditActors() {
  return useQuery({
    queryKey: ["audit", "actors"],
    queryFn: ({ signal }) => getAuditActors(signal),
  });
}

export function useAuditEvents(filters: AuditFilters, page: number, limit: number) {
  return useQuery({
    queryKey: ["audit", "events", filters, page, limit],
    queryFn: ({ signal }) => getAuditEvents(filters, page, limit, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAssetActivity(assetId: string, page: number) {
  return useQuery({
    queryKey: ["audit", "asset", assetId, page],
    queryFn: ({ signal }) => getAssetActivity(assetId, page, signal),
  });
}
