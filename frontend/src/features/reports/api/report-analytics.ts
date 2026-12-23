import { api } from "@/lib/api";
import type { ReportFilters } from "./reports";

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

export async function getAnalyticsReport(
  view: AnalyticsReport["view"],
  filters: ReportFilters,
  signal: AbortSignal,
) {
  return (
    await api<AnalyticsReport>(`/reports/analytics/${view}`, {
      params: { ...filters },
      signal,
    })
  ).data;
}
