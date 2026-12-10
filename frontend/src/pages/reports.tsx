import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { History, RefreshCw } from "lucide-react";
import { Tabs } from "radix-ui";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { downloadCsv, formatCsvRows } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/services/api";
import { getAnalyticsReport, type AnalyticsReport, type AnalyticsView } from "@/services/report-analytics";
import { getReport, getReportOverview, reportCellText, reportViews, type ReportFilters, type ReportOverview } from "@/services/reports";
import { ErrorState } from "@/shared/feedback";
import { ExportCsvButton, useRecords, WorkflowFilter, WorkflowHeader, type Named } from "@/shared/workflow-ui";
import { analyticsCount, ReportsAnalytics, reportSummary } from "./reports-analytics";
import { integer, ReportsLoading, ReportsOverview } from "./reports-overview";

const views = {
  overview: { label: "Overview", date: "Registered" },
  utilization: { label: "Asset Utilization", date: "Registered" },
  maintenance: { label: "Maintenance & Costs", date: "Task created" },
  assignments: { label: "Assignments & Returns", date: "Assigned or returned" },
  damage: { label: "Damage & Loss", date: "Incident date" },
  licenses: { label: "Software Licenses", date: "Purchased or added" },
} satisfies Record<AnalyticsView, { label: string; date: string }>;

const tabs = Object.keys(views) as AnalyticsView[];
const defaultFilters: ReportFilters = { departmentId: "", locationId: "", categoryId: "", period: "6m" };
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

type Report = AnalyticsReport | { view: "overview"; data: ReportOverview };
type Export = { view: AnalyticsView; rows: string[][]; scope: string };

async function prepareExport({ report, filters, scope }: { report: Report; filters: ReportFilters; scope: string }): Promise<Export> {
  if (report.view !== "overview") {
    const summary = reportSummary(report);
    return { view: report.view, scope, rows: [summary.headers, ...summary.rows.map(({ cells }) => cells)] };
  }

  const limit = 500;
  const first = await getReport("inventory", filters, 1, limit);
  const rows = [...first.rows];
  for (let page = 2; page <= (first.meta?.totalPages ?? 1); page++) {
    rows.push(...(await getReport("inventory", filters, page, limit)).rows);
  }
  return { view: "overview", scope, rows: [[...reportViews.inventory.headers], ...rows.map((row) => row.cells.map(reportCellText))] };
}

function ExportPreview({ pending, onClose, restoreFocus }: { pending: Export | null; onClose: () => void; restoreFocus: () => void }) {
  return <Dialog open={Boolean(pending)} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <DialogHeader>
        <DialogTitle>Export Report CSV</DialogTitle>
        <DialogDescription>{pending && views[pending.view].label} · {pending?.scope}</DialogDescription>
      </DialogHeader>
      {pending && <div className="grid min-w-0 gap-2">
        <p className="text-sm text-muted-foreground">{integer.format(pending.rows.length - 1)} records to export</p>
        <pre aria-label="CSV preview" className="max-w-full overflow-x-auto rounded-md border bg-muted p-3 font-mono text-xs">{formatCsvRows(pending.rows.slice(0, 4))}</pre>
      </div>}
      <DialogFooter>
        <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
        <Button onClick={() => {
          if (!pending) return;
          downloadCsv(`assetflow-${pending.view === "overview" ? "inventory" : pending.view}.csv`, pending.rows);
          toast.success("CSV exported");
          onClose();
        }}>Download CSV</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

export function Reports() {
  const [view, setView] = useState<AnalyticsView>("overview");
  const [filters, setFilters] = useState<ReportFilters>(defaultFilters);
  const [page, setPage] = useState(1);
  const [exportPreview, setExportPreview] = useState<Export | null>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const departments = useRecords<Named>("/departments");
  const locations = useRecords<Named>("/locations");
  const categories = useRecords<Named>("/categories");
  const isSoftware = view === "licenses";
  const scope = isSoftware ? { ...defaultFilters, period: filters.period } : filters;
  const report = useQuery({
    queryKey: ["reports", "analytics", view, scope],
    queryFn: async ({ signal }): Promise<Report> => view === "overview"
      ? { view, data: await getReportOverview(scope, signal) }
      : getAnalyticsReport(view, scope, signal),
  });
  const prepare = useMutation({ mutationFn: prepareExport });
  const data = report.data;
  const summary = useMemo(() => data && data.view !== "overview" ? reportSummary(data) : undefined, [data]);
  const [total, unit] = !data ? [0, "records"] : data.view === "overview" ? [data.data.totalAssets, "assets"] : analyticsCount(data);
  const filtersChanged = scope.departmentId !== "" || scope.locationId !== "" || scope.categoryId !== "" || scope.period !== defaultFilters.period;
  const canExport = data?.view === "overview" ? total > 0 : Boolean(summary?.rows.length);
  const dateLabel = dateRanges.find(({ value }) => value === filters.period)?.label ?? "All dates";
  const chartRange = filters.period ? dateLabel : "Last 6 calendar months";
  const scopeLabel = [
    dateLabel,
    isSoftware ? "Organization-wide" : [
      departments.data?.find(({ id }) => String(id) === scope.departmentId)?.name ?? "All departments",
      locations.data?.find(({ id }) => String(id) === scope.locationId)?.name ?? "All locations",
      categories.data?.find(({ id }) => String(id) === scope.categoryId)?.name ?? "All categories",
    ].join(" · "),
  ].join(" · ");

  function setFilter(field: keyof ReportFilters, next: string) {
    setFilters((previous) => ({ ...previous, [field]: next }));
    setPage(1);
  }

  return <div className="@container/reports grid min-w-0 gap-5">
    <WorkflowHeader title="Reports & Analytics"
      description="Analyze asset utilization, lifecycle performance, maintenance costs, and organizational trends.">
      <Button variant="outline" asChild><Link to="/audit"><History data-icon="inline-start" />Audit Logs</Link></Button>
      <Button type="button" variant="outline" disabled={report.isFetching} onClick={() => void report.refetch()}>
        <RefreshCw data-icon="inline-start" />Refresh
      </Button>
      <ExportCsvButton ref={exportButton} variant="default" pending={prepare.isPending} disabled={!canExport}
        onClick={() => {
          if (!data) return;
          prepare.mutate({ report: data, filters: scope, scope: scopeLabel }, {
            onSuccess: (result) => {
              if (result.rows.length < 2) toast.info("No matching records to export");
              else setExportPreview(result);
            },
            onError: (error) => toast.error(errorMessage(error)),
          });
        }} />
    </WorkflowHeader>

    <section aria-label="Report filters" className="dash-panel grid min-w-0 gap-3 px-3 py-3 sm:px-4 @min-[49rem]/reports:grid-cols-[minmax(0,1fr)_auto] @min-[49rem]/reports:items-end">
      <div className={cn(
        "grid min-w-0 items-end gap-3 @min-[20rem]/reports:grid-cols-2",
        "[&_[data-slot=workflow-filter]]:w-full [&_[data-slot=workflow-filter]]:pointer-coarse:h-11",
        "[&_[data-slot=select-value]]:block! [&_[data-slot=select-value]]:truncate",
        isSoftware ? "max-w-sm" : "@min-[42rem]/reports:grid-cols-4",
      )}>
        <label className="grid min-w-0 gap-1">
          <span className="text-xs font-medium" title={views[view].date}>
            Date range<span className="hidden font-normal text-muted-foreground @min-[65rem]/reports:inline"> · {views[view].date}</span>
          </span>
          <WorkflowFilter label="Filter by date range" value={filters.period}
            onChange={(next) => setFilter("period", next)} options={dateRanges} />
        </label>
        {isSoftware ? <div className="grid min-w-0 content-start gap-1">
          <span className="text-xs font-medium">Scope</span>
          <span className="flex min-h-8 items-center text-sm text-muted-foreground pointer-coarse:min-h-11">Organization-wide</span>
        </div> : <>
          <label className="grid min-w-0 gap-1">
            <span className="text-xs font-medium">Department</span>
            <WorkflowFilter label="Filter by department" value={scope.departmentId} onChange={(next) => setFilter("departmentId", next)}
              options={[{ value: "", label: "All departments" }, ...(departments.data ?? []).map(option)]} />
          </label>
          <label className="grid min-w-0 gap-1">
            <span className="text-xs font-medium">Location</span>
            <WorkflowFilter label="Filter by location" value={scope.locationId} onChange={(next) => setFilter("locationId", next)}
              options={[{ value: "", label: "All locations" }, ...(locations.data ?? []).map(option)]} />
          </label>
          <label className="grid min-w-0 gap-1">
            <span className="text-xs font-medium">Category</span>
            <WorkflowFilter label="Filter by category" value={scope.categoryId} onChange={(next) => setFilter("categoryId", next)}
              options={[{ value: "", label: "All categories" }, ...(categories.data ?? []).map(option)]} />
          </label>
        </>}
      </div>
      <div className="flex min-w-0 items-center justify-between gap-3 border-t pt-2 @min-[49rem]/reports:border-t-0 @min-[49rem]/reports:border-l @min-[49rem]/reports:pt-0 @min-[49rem]/reports:pl-3">
        <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {report.isPending ? "Loading records…" : report.isSuccess ? `${integer.format(total)} ${total === 1 ? unit.slice(0, -1) : unit} in scope` : ""}
        </span>
        <Button type="button" variant="ghost" className="pointer-coarse:h-11" disabled={!filtersChanged}
          onClick={() => {
            setFilters((previous) => isSoftware ? { ...previous, period: defaultFilters.period } : defaultFilters);
            setPage(1);
          }}>Reset filters</Button>
      </div>
    </section>

    {!isSoftware && (departments.isError || locations.isError || categories.isError) && <ErrorState message="Unable to load report filters." retry={() => {
      if (departments.isError) void departments.refetch();
      if (locations.isError) void locations.refetch();
      if (categories.isError) void categories.refetch();
    }} />}

    <Tabs.Root value={view} activationMode="manual" className="grid min-w-0 gap-4" onValueChange={(next) => {
      const tab = tabs.find((value) => value === next);
      if (!tab) return;
      setView(tab);
      setPage(1);
    }}>
      <Tabs.List aria-label="Report views" className="flex min-w-0 flex-wrap gap-x-5 gap-y-1 border-b">
        {tabs.map((tab) => <Tabs.Trigger key={tab} value={tab}
          className="min-h-9 rounded-t-sm border-b-2 border-transparent px-1 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=active]:border-primary data-[state=active]:text-primary pointer-coarse:min-h-11">
          {views[tab].label}
        </Tabs.Trigger>)}
      </Tabs.List>
      <Tabs.Content key={view} value={view} className="grid min-w-0 gap-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {report.isError ? <ErrorState message={errorMessage(report.error)} retry={() => void report.refetch()} />
          : !data ? <ReportsLoading overview={view === "overview"} compact={view === "overview" || isSoftware} />
          : data.view === "overview" ? <ReportsOverview data={data.data} range={chartRange} />
          : summary && <ReportsAnalytics data={data} summary={summary} range={chartRange} page={page} onPage={setPage} />}
      </Tabs.Content>
    </Tabs.Root>
    <ExportPreview pending={exportPreview} onClose={() => setExportPreview(null)} restoreFocus={() => exportButton.current?.focus()} />
  </div>;
}

