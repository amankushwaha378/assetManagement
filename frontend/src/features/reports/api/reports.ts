import { api } from "@/lib/api";

export interface ReportFilters {
  departmentId: string;
  categoryId: string;
  period: string;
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

export async function getReportOverview(
  filters: ReportFilters,
  signal: AbortSignal,
) {
  return (
    await api<ReportOverview>("/reports/overview", {
      params: { ...filters },
      signal,
    })
  ).data;
}
