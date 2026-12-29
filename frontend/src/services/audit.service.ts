import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { Activity } from "@/lib/asset-records";
import type { AuditActor, AuditEvent, AuditFilters } from "@/features/audit/lib/audit.types";

export function getAuditActors(signal: AbortSignal) {
  return api<AuditActor[]>("/audit/actors", { signal });
}

export function getAuditEvents(
  filters: AuditFilters,
  page: number,
  limit: number,
  signal: AbortSignal,
) {
  return api<AuditEvent[]>("/audit/events", {
    signal,
    params: { ...filters, search: filters.search.trim(), page, limit },
  });
}

export function loadAuditEvents(filters: AuditFilters) {
  return loadRecords<AuditEvent>("/audit/events", undefined, {
    ...filters,
    search: filters.search.trim(),
  });
}

export function getAssetActivity(assetId: string, page: number, signal: AbortSignal) {
  return api<{ events: Activity[] }>(`/audit/assets/${assetId}`, {
    signal,
    params: { page, limit: 8 },
  });
}
