import { useQuery } from "@tanstack/react-query";
import type { AnalyticsView, Report, ReportFilters } from "@/features/reports/lib/reports.types";
import {
  getAnalyticsReport,
  getReportCategories,
  getReportDepartments,
  getReportOverview,
} from "@/services/reports.service";

export function useReport(view: AnalyticsView, filters: ReportFilters) {
  return useQuery({
    queryKey: ["reports", "analytics", view, filters],
    queryFn: async ({ signal }): Promise<Report> =>
      view === "overview"
        ? { view, data: await getReportOverview(filters, signal) }
        : getAnalyticsReport(view, filters, signal),
  });
}

export function useReportFilterOptions() {
  const departments = useQuery({
    queryKey: ["departments", "workspace", undefined],
    queryFn: ({ signal }) => getReportDepartments(signal),
  });
  const categories = useQuery({
    queryKey: ["categories", "workspace", undefined],
    queryFn: ({ signal }) => getReportCategories(signal),
  });
  return { departments, categories };
}
