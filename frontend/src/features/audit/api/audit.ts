import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { loadRecords } from "@/lib/load-records";
import type { Activity } from "@/services/assets";

export interface AuditEvent {
  id: number;
  assetId: number;
  assetTag: string;
  manufacturer: string;
  modelName: string;
  actorId: number | null;
  actorName: string;
  eventType:
    | "CREATED"
    | "ASSIGNED"
    | "RETURNED"
    | "TRANSFERRED"
    | "REPAIRED"
    | "DAMAGED"
    | "REPORTED_LOST"
    | "STATUS_CHANGED"
    | "RETIRED";
  description: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
}

interface AuditActor {
  id: number | null;
  name: string;
}
interface AuditFilters {
  search: string;
  eventType: string;
  actorId: string;
  startDate: string;
  sort: string;
}

export const auditActorsQuery = queryOptions({
  queryKey: ["audit", "actors"],
  queryFn: ({ signal }) => api<AuditActor[]>("/audit/actors", { signal }),
});

export function auditEventsQuery(
  filters: AuditFilters,
  page: number,
  limit: number,
) {
  return queryOptions({
    queryKey: ["audit", "events", filters, page, limit],
    queryFn: ({ signal }) =>
      api<AuditEvent[]>("/audit/events", {
        signal,
        params: { ...filters, search: filters.search.trim(), page, limit },
      }),
  });
}

export function loadAuditEvents(filters: AuditFilters) {
  return loadRecords<AuditEvent>("/audit/events", undefined, {
    ...filters,
    search: filters.search.trim(),
  });
}

export function assetActivityQuery(assetId: string, page: number) {
  return queryOptions({
    queryKey: ["audit", "asset", assetId, page],
    queryFn: ({ signal }) =>
      api<{ events: Activity[] }>(`/audit/assets/${assetId}`, {
        signal,
        params: { page, limit: 8 },
      }),
  });
}
