import { CircleAlert, DollarSign, Gauge, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import type { ReportOverview } from "@/services/reports";
import type { ReportPoint } from "@/services/report-analytics";
import { Skeleton } from "@/components/ui/skeleton";
import { formatStatus } from "@/shared/asset-ui";
import { StatusDonut } from "@/shared/status-donut";
import { WorkflowMetrics } from "@/shared/workflow-ui";
import { cn } from "@/lib/utils";

export const integer = new Intl.NumberFormat();
export const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
export const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const compactCurrency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });
export const share = (amount: number, total: number) => total ? amount / total : 0;
const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short", timeZone: "UTC" });
const monthTitle = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
const chartHeight = "h-72";

const statusColors: Record<string, string> = {
  ASSIGNED: "var(--dash-assigned)",
  AVAILABLE: "var(--dash-available)",
  RESERVED: "var(--dash-reserved)",
  UNDER_REPAIR: "var(--dash-warning)",
  RETIRED: "var(--dash-retired)",
  LOST: "var(--dash-lost)",
};

function ChartPanel({ title, detail, children, compactHeader = false }: {
  title: string; detail?: string; children: ReactNode; compactHeader?: boolean;
}) {
  return <section aria-label={title} data-slot="report-chart"
    className={cn("dash-panel @container/chart grid gap-3 p-4 sm:p-5", chartHeight,
      compactHeader ? "grid-rows-[1.25rem_minmax(0,1fr)]" : "grid-rows-[2.5rem_minmax(0,1fr)]")}>
    <header className="min-w-0">
      <h2 className="dash-title">{title}</h2>
      {detail && <p title={detail} className="truncate text-xs text-muted-foreground">{detail}</p>}
    </header>
    <div data-slot="report-chart-body" className="flex min-h-0 min-w-0 flex-col">{children}</div>
  </section>;
}

export function ReportChartGrid({ children, breakdown = false, compact = false }: { children: ReactNode; breakdown?: boolean; compact?: boolean }) {
  return <div className={cn("grid min-w-0 gap-4", breakdown
    ? "@min-[46rem]/reports:grid-cols-2 @min-[56rem]/reports:grid-cols-3"
    : "@min-[46rem]/reports:grid-cols-2", compact && "[&>*]:h-60")}>
    {children}
  </div>;
}

export function ReportsLoading({ overview, compact }: { overview: boolean; compact: boolean }) {
  return <div role="status" aria-label="Loading analytics" className="grid min-w-0 gap-4">
    <div className="grid gap-px overflow-hidden rounded-md border bg-border @min-[26rem]/reports:grid-cols-2 @min-[52rem]/reports:grid-cols-4">
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-26 rounded-none" />)}
    </div>
    <ReportChartGrid compact={compact}>{[0, 1].map((i) => <Skeleton key={i} className={chartHeight} />)}</ReportChartGrid>
    {overview && <ReportChartGrid breakdown>{[0, 1, 2].map((i) => <Skeleton key={i} className={chartHeight} />)}</ReportChartGrid>}
  </div>;
}

function EmptyChart({ children }: { children: ReactNode }) {
  return <p className="grid min-h-0 flex-1 place-items-center rounded-sm border border-dashed px-3 py-5 text-center text-xs text-muted-foreground">
    {children}
  </p>;
}

export function DonutChart({ title, unit, entries, empty }: {
  title: string;
  unit: string;
  entries: { label: string; count: number; color: string }[];
  empty: string;
}) {
  const total = entries.reduce((sum, entry) => sum + entry.count, 0);
  return <ChartPanel title={title} compactHeader>
    {total > 0 ? <StatusDonut entries={entries} total={total} unit={unit} /> : <EmptyChart>{empty}</EmptyChart>}
  </ChartPanel>;
}

export function TrendChart({ title, detail, timeline, color, money = false, empty }: {
  title: string;
  detail?: string;
  timeline: ReportPoint[];
  color: string;
  money?: boolean;
  empty: string;
}) {
  const peak = Math.max(...timeline.map(({ value }) => value), 0);
  const format = money ? compactCurrency : integer;
  const precise = money ? currency : integer;
  const points = timeline.map((entry, index) => ({
    x: (index + 0.5) * 100 / timeline.length,
    y: 100 - entry.value * 100 / (peak || 1),
    date: new Date(`${entry.month}-01T00:00:00Z`),
    value: entry.value,
  }));
  const path = points.map(({ x, y }) => `${x},${y}`).join(" ");

  return <ChartPanel title={title} detail={detail}>
    {peak === 0 ? <EmptyChart>{empty}</EmptyChart> : (
        <div className="relative grid min-h-0 min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] gap-x-2 gap-y-2" style={{ color }}>
        <div aria-hidden="true" className="flex flex-col justify-between pb-0.5 text-right font-mono text-[10px] leading-none text-muted-foreground">
          <span>{format.format(peak)}</span><span>{format.format(0)}</span>
        </div>
        <div aria-hidden="true" className="relative min-h-0 min-w-0" data-slot="report-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full overflow-visible">
            {[0, 50, 100].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="var(--border)" vectorEffect="non-scaling-stroke" />)}
            <polygon points={`${points[0].x},100 ${path} ${points.at(-1)!.x},100`} fill="currentColor" opacity="0.1" />
            <polyline points={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {points.map(({ x, y, date, value }) => <span key={date.toISOString()}
            title={`${monthTitle.format(date)} · ${precise.format(value)}`}
            className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-current bg-card"
            style={{ left: `${x}%`, top: `${y}%` }} />)}
        </div>
        <div aria-hidden="true" className="col-start-2 grid text-center font-mono text-[10px] text-muted-foreground"
          style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}>
          {points.map(({ date }, index) => <span key={date.toISOString()}>{points.length <= 6 || index === points.length - 1 || (index % 2 === 0 && index < points.length - 2) ? monthLabel.format(date) : ""}</span>)}
        </div>
        <ul className="sr-only">{points.map(({ date, value }) => <li key={date.toISOString()}>
          {monthTitle.format(date)}: {precise.format(value)}
        </li>)}</ul>
      </div>
    )}
  </ChartPanel>;
}

export function BarChart({ title, detail, entries, color, scale, format = integer.format, empty }: {
  title: string;
  detail?: string;
  entries: { label: string; value: number; note?: string }[];
  color: string;
  scale?: number;
  format?: (value: number) => string;
  empty: string;
}) {
  const maximum = scale ?? (Math.max(...entries.map(({ value }) => value), 0) || 1);
  return <ChartPanel title={title} detail={detail}>
    {entries.length === 0 ? <EmptyChart>{empty}</EmptyChart> : (
      <ol className="grid min-h-0 content-start gap-3 overflow-y-auto pr-1">
        {entries.map(({ label, value, note }, index) => <li key={`${label}-${index}`} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="min-w-0 wrap-anywhere">{label}</span>
            <span className="dash-mono shrink-0">{format(value)}{note && <> · {note}</>}</span>
          </div>
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${value / maximum * 100}%`, background: color }} />
          </div>
        </li>)}
      </ol>
    )}
  </ChartPanel>;
}

function CategoryDistribution({ entries }: { entries: ReportOverview["categories"] }) {
  const maximum = Math.max(...entries.map(({ count }) => count), 1);
  return <ChartPanel title="Distribution by Category" detail="Top 6 by asset count">
    {entries.length === 0 ? <EmptyChart>No assets match these filters.</EmptyChart> : (
      <ol className="grid min-h-0 flex-1 gap-1.5"
        style={{ gridTemplateColumns: `repeat(${entries.length}, minmax(0, 1fr))` }}>
        {entries.map(({ label, count }, index) => <li key={`${label}-${index}`} className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_1.75rem] gap-2 text-center">
          <div className="flex min-h-0 min-w-0 flex-col justify-end gap-1 border-b">
            <span className="dash-mono">{integer.format(count)}</span>
            <div aria-hidden="true" className="mx-auto w-3/4 max-w-10 rounded-t-sm bg-[var(--dash-available)]"
              style={{ height: `${count / maximum * 78}%` }} />
          </div>
          <span className="line-clamp-2 text-[11px] wrap-anywhere text-muted-foreground" title={label}>{label}</span>
        </li>)}
      </ol>
    )}
  </ChartPanel>;
}

export function ReportsOverview({ data, range }: { data: ReportOverview; range: string }) {
  const assigned = data.statuses.find(({ status }) => status === "ASSIGNED")?.count ?? 0;
  return <>
    <WorkflowMetrics label="Overview metrics" cards={[
      { label: "Total asset value", value: compactCurrency.format(data.assetValue), icon: DollarSign, description: `${integer.format(data.totalAssets)} tracked assets` },
      { label: "Asset utilization rate", value: percent.format(share(assigned, data.totalAssets)), icon: Gauge, description: `${integer.format(assigned)} assigned` },
      { label: "Total maintenance cost", value: compactCurrency.format(data.maintenanceCost), icon: Wrench, description: `${integer.format(data.maintenanceTasks)} tasks` },
      { label: "Asset loss & damage rate", value: percent.format(data.incidentRate), icon: CircleAlert, description: `${integer.format(data.damageReports)} damage reports · ${integer.format(data.lossReports)} lost` },
    ]} />
    <ReportChartGrid compact>
      <DonutChart title="Asset Status Distribution" unit="tracked assets" empty="No assets match these filters."
        entries={[...data.statuses].sort((a, b) => b.count - a.count).map(({ status, count }) => ({
          label: formatStatus(status), count, color: statusColors[status] ?? "var(--muted-foreground)",
        }))} />
      <TrendChart title="Asset Acquisition Trends" detail={`Monthly registrations · ${range}`}
        timeline={data.timeline.map(({ month, registrations }) => ({ month, value: registrations }))}
        color="var(--primary)" empty="No asset registrations in this range." />
    </ReportChartGrid>
    <ReportChartGrid breakdown>
      <BarChart title="Assets by Department" detail="Top 6 by asset count" color="var(--primary)" empty="No assets match these filters."
        entries={data.departments.map(({ label, count }) => ({ label, value: count }))} />
      <TrendChart title="Maintenance Cost Trends" detail={`By task creation · ${range}`}
        timeline={data.timeline.map(({ month, maintenanceCost }) => ({ month, value: maintenanceCost }))}
        color="var(--dash-warning)" money empty="No maintenance costs recorded in this range." />
      <CategoryDistribution entries={data.categories} />
    </ReportChartGrid>
  </>;
}
