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

export interface AuditActor {
  id: number | null;
  name: string;
}
export interface AuditFilters {
  search: string;
  eventType: string;
  actorId: string;
  startDate: string;
  sort: string;
}
