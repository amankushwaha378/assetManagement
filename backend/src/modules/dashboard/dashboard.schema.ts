import { z } from "zod";

export const recentActivityQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(10),
});

export type RecentActivityQuery = z.infer<typeof recentActivityQuerySchema>;

export interface DashboardMetricsResponse {
  assets: {
    totalCount: number;
    totalValuation: number;
    activeSites: number;
    activeWarrantyCount: number;
    expiringWarrantyCount: number;
    byStatus: Record<string, number>;
    byCondition: Record<string, number>;
  };
  people: { active: number };
  licenses: {
    totalLicenses: number;
    totalSeats: number;
    seatsUsed: number;
    totalSpend: number;
  };
  assignments: { active: number; unconfirmed: number; overdue: number };
  requests: { total: number; pending: number; approved: number };
  maintenance: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
  };
}

export interface DepartmentAllocationItem {
  departmentId: number | null;
  departmentName: string;
  assignedAssetCount: number;
  totalValuation: number;
}

export interface WorkflowQueuesResponse {
  pendingRequests: number;
  pendingReturns: number;
  pendingDamageReports: number;
  inProgressMaintenance: number;
  pendingTransfers: number;
}

export interface RecentActivityItem {
  id: number;
  assetId: number;
  assetTag: string;
  manufacturer: string;
  modelName: string;
  actorId: number | null;
  actorName: string;
  actorEmail: string | null;
  eventType: string;
  description: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
}
