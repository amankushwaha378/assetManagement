import { useMemo, useRef, useState } from "react";
import { History, MoreHorizontal, RefreshCw } from "lucide-react";
import { Tabs } from "radix-ui";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { errorMessage } from "@/lib/api";
import { useExportSelection } from "@/components/data-table/export-selection";
import { ErrorState } from "@/components/common/feedback";
import {
  ResetFiltersButton,
  ExportCsvButton,
  WorkflowFilter,
  WorkflowFilterBar,
  WorkflowHeader,
  WorkflowTabsList,
  type Named,
} from "@/shared/workflow-ui";
import {
  ExportReportDialog,
  type ReportExport,
} from "../components/ExportReportDialog";
import { ReportsAnalytics } from "../components/ReportsAnalytics";
import { ReportsLoading, ReportsOverview } from "../components/ReportsOverview";
import { useReport, useReportFilterOptions } from "../hooks/useReports";
import { reportSummary } from "../lib/report-summary";
import type { AnalyticsView, ReportFilters } from "../lib/reports.types";

const views = {
  overview: { label: "Overview", date: "Registered" },
  utilization: { label: "Asset Utilization", date: "Registered" },
  maintenance: { label: "Maintenance & Costs", date: "Task created" },
  assignments: { label: "Assignments & Returns", date: "Assigned or returned" },
  damage: { label: "Damage & Loss", date: "Incident date" },
  licenses: { label: "Software Licenses", date: "Purchased or added" },
} satisfies Record<AnalyticsView, { label: string; date: string }>;

const tabs = Object.keys(views) as AnalyticsView[];
const reportTabs = tabs.map((value) => ({ value, label: views[value].label }));
const defaultFilters: ReportFilters = {
  departmentId: "",
  categoryId: "",
  period: "6m",
};
const dateRanges = [
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "6m", label: "Last 6 months" },
  { value: "ytd", label: "Year to date" },
  { value: "12m", label: "Last 12 months" },
  { value: "", label: "All dates" },
  { value: "quarter", label: "This quarter" },
];
const option = ({ id, name }: Named) => ({ value: String(id), label: name });

export default function ReportsPage() {
  const [view, setView] = useState<AnalyticsView>("overview");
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
      <WorkflowHeader
        compact
        title="Reports & Analytics"
        description="Analyze asset utilization, lifecycle performance, maintenance costs, and organizational trends."
      />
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
        <WorkflowTabsList compact label="Report views" items={reportTabs} />
        <WorkflowFilterBar responsive label="Report filters">
          <WorkflowFilter
            label={`Filter by date range (${views[view].date})`}
            fieldLabel="Date range"
            value={filters.period}
            resetValue={defaultFilters.period}
            onChange={(next) => setFilter("period", next)}
            options={dateRanges}
          />
          {isSoftware ? (
            <span className="text-xs text-muted-foreground">
              Organization-wide
            </span>
          ) : (
            <>
              <WorkflowFilter
                label="Filter by department"
                fieldLabel="Department"
                value={scope.departmentId}
                onChange={(next) => setFilter("departmentId", next)}
                options={[
                  { value: "", label: "All" },
                  ...(departments.data ?? []).map(option),
                ]}
              />
              <WorkflowFilter
                label="Filter by category"
                fieldLabel="Category"
                value={scope.categoryId}
                onChange={(next) => setFilter("categoryId", next)}
                options={[
                  { value: "", label: "All" },
                  ...(categories.data ?? []).map(option),
                ]}
              />
            </>
          )}
          {hasFilters && (
            <ResetFiltersButton
              disabled={false}
              onReset={() => {
                setFilters(defaultFilters);
                setPage(1);
              }}
            />
          )}
          <div
            role="group"
            aria-label="Report actions"
            className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11"
          >
            {view !== "overview" && (
              <ExportCsvButton
                ref={exportButton}
                variant="default"
                disabled={!report.isSuccess}
                selectedCount={selection.selectedRows.length}
                totalCount={summary?.rows.length ?? 0}
                onExport={(exportScope) => {
                  if (!summary) return;
                  const exported =
                    exportScope === "all"
                      ? summary.rows
                      : selection.selectedRows;
                  setExportPreview({
                    view,
                    scope: scopeLabel,
                    rows: [
                      summary.headers,
                      ...exported.map(({ cells }) => cells),
                    ],
                  });
                }}
              />
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="pointer-coarse:size-11"
                  aria-label="More report actions"
                  title="More report actions"
                >
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-40">
                <DropdownMenuItem
                  disabled={report.isFetching}
                  onSelect={() => void report.refetch()}
                >
                  <RefreshCw aria-hidden="true" />
                  Refresh
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/audit">
                    <History aria-hidden="true" />
                    Audit Logs
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </WorkflowFilterBar>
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
              <ReportsAnalytics
                data={data}
                summary={summary}
                selection={selection}
                range={chartRange}
                page={page}
                onPage={setPage}
              />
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
