import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { Named } from "@/shared/workflow-ui";
import type {
  AnalyticsReport,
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
  return loadRecords<Named>("/departments", signal);
}

export function getReportCategories(signal: AbortSignal) {
  return loadRecords<Named>("/categories", signal);
}
