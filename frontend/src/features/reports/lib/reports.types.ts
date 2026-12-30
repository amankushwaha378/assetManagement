export interface ReportFilters {
  departmentId: string;
  categoryId: string;
  period: string;
}

export interface ReportFilterOption {
  id: number;
  name: string;
}

export interface ReportOverview {
  totalAssets: number;
  assetValue: number;
  statuses: { status: string; count: number }[];
  departments: { label: string; count: number }[];
  categories: { label: string; count: number }[];
  maintenanceCost: number;
  maintenanceTasks: number;
  damageReports: number;
  lossReports: number;
  incidentRate: number;
  timeline: { month: string; registrations: number; maintenanceCost: number }[];
}

type NamedCount = { id: string; label: string; count: number };
export type ReportPoint = { month: string; value: number };

export type AnalyticsReport =
  | {
      view: "utilization";
      total: number;
      assigned: number;
      available: number;
      idle: number;
      departments: (NamedCount & { assigned: number; available: number })[];
      categories: (NamedCount & { assigned: number; available: number })[];
    }
  | {
      view: "maintenance";
      spend: number;
      averageDays: number | null;
      eligible: number;
      completed: number;
      preventive: number;
      corrective: number;
      timeline: ReportPoint[];
      expenditure: { id: string; label: string; cost: number }[];
      recurring: {
        id: number;
        tag: string;
        model: string;
        department: string;
        tickets: number;
        cost: number;
        status: string;
      }[];
    }
  | {
      view: "assignments";
      issued: number;
      returned: number;
      overdue: number;
      averageDays: number | null;
      timeline: ReportPoint[];
      rows: {
        id: string;
        department: string;
        active: number;
        averageDays: number | null;
        overdue: number;
      }[];
    }
  | {
      view: "damage";
      damage: number;
      lost: number;
      affected: number;
      fleet: number;
      impact: number;
      timeline: ReportPoint[];
      categories: NamedCount[];
      rows: {
        id: string;
        department: string;
        damage: number;
        lost: number;
        impact: number;
      }[];
    }
  | {
      view: "licenses";
      rows: {
        id: number;
        name: string;
        seats: number;
        assigned: number;
        expiry: string | null;
        status: "active" | "expiring" | "expired";
      }[];
    };

export type AnalyticsView = AnalyticsReport["view"] | "overview";

export type Report = AnalyticsReport | { view: "overview"; data: ReportOverview };
