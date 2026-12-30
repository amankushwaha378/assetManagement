import { useMemo, useRef, useState } from "react";
import { Tabs } from "radix-ui";
import { ErrorState } from "@/components/common/feedback";
import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { useExportSelection } from "@/hooks/use-export-selection";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { useReport, useReportFilterOptions } from "@/hooks/useReports";
import { errorMessage } from "@/lib/api";
import AssetUtilization from "./asset-utilization/page";
import AssignmentsReturns from "./assignments-returns/page";
import { ExportReportDialog, type ReportExport } from "./components/form-dialog";
import { ReportsLoading } from "./components/loading";
import { AnalyticsSummaryTable } from "./components/table";
import { dateRanges, ReportsToolbar } from "./components/toolbar";
import DamageLoss from "./damage-loss/page";
import { reportSummary } from "./lib/report-summary";
import type { AnalyticsView, ReportFilters } from "./lib/reports.types";
import MaintenanceCosts from "./maintenance-costs/page";
import ReportsOverview from "./overview/page";
import SoftwareLicenses from "./software-licenses/page";

const views = {
  overview: { label: "Overview", date: "Registered" },
  utilization: { label: "Asset Utilization", date: "Registered" },
  maintenance: { label: "Maintenance & Costs", date: "Task created" },
  assignments: { label: "Assignments & Returns", date: "Assigned or returned" },
  damage: { label: "Damage & Loss", date: "Incident date" },
  licenses: { label: "Software Licenses", date: "Purchased or added" },
} satisfies Record<AnalyticsView, { label: string; date: string }>;

const tabs = Object.keys(views) as AnalyticsView[];
const defaultFilters: ReportFilters = {
  departmentId: "",
  categoryId: "",
  period: "6m",
};
export default function ReportsPage() {
  const [view, setView] = useUrlFilter("tab", tabs, "overview");
  const [filters, setFilters] = useState<ReportFilters>(defaultFilters);
  const [page, setPage] = useState(1);
  const [exportPreview, setExportPreview] = useState<ReportExport | null>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const { departments, categories } = useReportFilterOptions();
  const isSoftware = view === "licenses";
  const scope = isSoftware
    ? { ...defaultFilters, period: filters.period }
    : filters;
  const report = useReport(view, scope);
  const data = report.data;
  const summary = useMemo(
    () => (data && data.view !== "overview" ? reportSummary(data) : undefined),
    [data],
  );
  const selection = useExportSelection(
    summary?.rows ?? [],
    (row) => row.cells[0] ?? row.id,
    JSON.stringify([view, scope]),
  );
  const hasFilters =
    scope.period !== defaultFilters.period ||
    Boolean(scope.departmentId || scope.categoryId);
  const dateLabel =
    dateRanges.find(({ value }) => value === filters.period)?.label ??
    "All dates";
  const chartRange = filters.period ? dateLabel : "Last 6 calendar months";
  const scopeLabel = [
    dateLabel,
    isSoftware
      ? "Organization-wide"
      : [
          departments.data?.find(({ id }) => String(id) === scope.departmentId)
            ?.name ?? "All departments",
          categories.data?.find(({ id }) => String(id) === scope.categoryId)
            ?.name ?? "All categories",
        ].join(" · "),
  ].join(" · ");

  function setFilter(field: keyof ReportFilters, next: string) {
    setFilters((previous) => ({ ...previous, [field]: next }));
    setPage(1);
  }

  return (
    <div className="@container/reports grid min-w-0">
      <h1 className="sr-only">Reports &amp; Analytics</h1>
      <p className="sr-only">Analyze asset utilization, lifecycle performance, maintenance costs, and organizational trends.</p>
      <Tabs.Root
        value={view}
        activationMode="manual"
        className="grid min-w-0 gap-4"
        onValueChange={(next) => {
          const tab = tabs.find((value) => value === next);
          if (!tab) return;
          setView(tab);
          setPage(1);
        }}
      >
        <ScrollableTabs>
          <Tabs.List aria-label="Report views" data-compact-workflow-tabs className="workflow-tab-bar">
            {tabs.map((tab) => (
              <Tabs.Trigger key={tab} value={tab} className="workflow-tab">
                {views[tab].label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </ScrollableTabs>
        <ReportsToolbar
          dateField={views[view].date}
          defaultPeriod={defaultFilters.period}
          filters={scope}
          isSoftware={isSoftware}
          hasFilters={hasFilters}
          departments={departments.data ?? []}
          categories={categories.data ?? []}
          setFilter={setFilter}
          onReset={() => {
            setFilters(defaultFilters);
            setPage(1);
          }}
          showExport={view !== "overview"}
          canExport={report.isSuccess}
          exportButton={exportButton}
          selectedCount={selection.selectedRows.length}
          totalCount={summary?.rows.length ?? 0}
          onExport={(exportScope) => {
            if (!summary || view === "overview") return;
            const exported = exportScope === "all" ? summary.rows : selection.selectedRows;
            setExportPreview({
              view,
              scope: scopeLabel,
              rows: [summary.headers, ...exported.map(({ cells }) => cells)],
            });
          }}
          refreshing={report.isFetching}
          onRefresh={() => void report.refetch()}
        />
        {!isSoftware && (departments.isError || categories.isError) && (
          <ErrorState
            message="Unable to load report filters."
            retry={() => {
              if (departments.isError) void departments.refetch();
              if (categories.isError) void categories.refetch();
            }}
          />
        )}
        <Tabs.Content
          key={view}
          value={view}
          className="grid min-w-0 gap-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {report.isError ? (
            <ErrorState
              message={errorMessage(report.error)}
              retry={() => void report.refetch()}
            />
          ) : !data ? (
            <ReportsLoading
              overview={view === "overview"}
              compact={view === "overview" || isSoftware}
            />
          ) : data.view === "overview" ? (
            <ReportsOverview data={data.data} range={chartRange} />
          ) : (
            summary && (
              <>
                {data.view === "utilization" && (
                  <AssetUtilization data={data} />
                )}
                {data.view === "maintenance" && (
                  <MaintenanceCosts data={data} range={chartRange} />
                )}
                {data.view === "assignments" && (
                  <AssignmentsReturns data={data} range={chartRange} />
                )}
                {data.view === "damage" && (
                  <DamageLoss data={data} range={chartRange} />
                )}
                {data.view === "licenses" && (
                  <SoftwareLicenses data={data} />
                )}
                <AnalyticsSummaryTable
                  summary={summary}
                  selection={selection}
                  page={page}
                  onPage={setPage}
                />
              </>
            )
          )}
        </Tabs.Content>
      </Tabs.Root>
      <ExportReportDialog
        pending={exportPreview}
        viewLabel={exportPreview ? views[exportPreview.view].label : undefined}
        onClose={() => setExportPreview(null)}
        restoreFocus={() => exportButton.current?.focus()}
      />
    </div>
  );
}
