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

export interface DashboardQueues {
  pendingReturns: number;
  pendingDamageReports: number;
  pendingTransfers: number;
}
