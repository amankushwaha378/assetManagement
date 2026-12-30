import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type {
  AnalyticsReport,
  ReportFilterOption,
  ReportFilters,
  ReportOverview,
} from "@/features/reports/lib/reports.types";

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

export function getReportDepartments(signal: AbortSignal) {
  return loadRecords<ReportFilterOption>("/departments", signal);
}

export function getReportCategories(signal: AbortSignal) {
  return loadRecords<ReportFilterOption>("/categories", signal);
}
