import { useMemo } from "react";
import type { ExportSelection } from "@/hooks/use-export-selection";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Archive,
  CalendarClock,
  CalendarX,
  CheckCircle2,
  CircleAlert,
  Clock3,
  DollarSign,
  Gauge,
  Hourglass,
  KeyRound,
  PackageCheck,
  RotateCcw,
  SearchX,
  Wrench,
} from "lucide-react";
import type { AnalyticsReport } from "../lib/reports.types";
import { DataTable } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { AssetIdentity, DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { RecordDetails } from "@/shared/record-details";
import { RowDetailButton } from "@/shared/row-action";
import { useRowDetails } from "@/hooks/use-row-details";
import { DashStatus } from "@/shared/stitch-status";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { WorkflowMetrics } from "@/shared/workflow-ui";
import {
  BarChart,
  DonutChart,
  ReportChartGrid,
  TrendChart,
} from "./ReportCharts";
import {
  compactCurrency,
  currency,
  duration,
  integer,
  percent,
  share,
} from "../lib/report-format";
import type { Summary, SummaryRow } from "../lib/report-summary";

const warning = "var(--dash-warning)";
const primary = "var(--primary)";
const positive = "var(--dash-available)";
const danger = "var(--dash-lost)";
const emptyAssets = "No assets match these filters.";

function AnalyticsSummaryTable({
  summary,
  selection,
  page,
  onPage,
}: {
  summary: Summary;
  selection: ExportSelection<SummaryRow>;
  page: number;
  onPage: (page: number) => void;
}) {
  const { pageSize, changePageSize } = useTablePageSize(onPage);
  const pages = Math.ceil(summary.rows.length / pageSize);
  const current = Math.min(page, Math.max(1, pages));
  const details = useRowDetails<string>();
  const openDetails = details.open;
  const selected = summary.rows.find(
    (row) => row.id === details.id && row.assetId,
  );
  const columns = useMemo<ColumnDef<SummaryRow>[]>(() => {
    const hasAssets = summary.headers[0] === "Asset Tag";
    const dataColumns: ColumnDef<SummaryRow>[] = summary.headers.flatMap(
      (header, index): ColumnDef<SummaryRow>[] => {
        if (hasAssets && index === 1) return [];
        return [
          {
            id: header,
            header: hasAssets && index === 0 ? "Asset" : header,
            cell: ({ row: { original } }) => {
              const value = original.cells[index];
              if (hasAssets && index === 0)
                return <AssetIdentity label={original.cells[1]} tag={value} />;
              if (header === "Status" && original.tone)
                return <DashStatus tone={original.tone} label={value} />;
              return <span className="text-xs tabular-nums">{value}</span>;
            },
          },
        ];
      },
    );
    if (hasAssets)
      dataColumns.push({
        id: "actions",
        header: "Actions",
        cell: ({ row: { original } }) => (
          <RowDetailButton
            aria-label={`Details for ${original.cells[0]}`}
            onClick={(event) => openDetails(event, original.id)}
          >
            Details
          </RowDetailButton>
        ),
      });
    return dataColumns;
  }, [openDetails, summary.headers]);
  return (
    <section aria-label={summary.title} className="dash-panel overflow-hidden">
      {summary.detail && (
        <p className="dash-mono border-b px-3 py-2">{summary.detail}</p>
      )}
      <DataTable
        caption={summary.title}
        embedded
        responsive
        columns={columns}
        rows={summary.rows.slice((current - 1) * pageSize, current * pageSize)}
        rowId={(row) => row.id}
        selection={selection}
        page={current}
        pages={pages}
        total={summary.rows.length}
        pageSize={pageSize}
        onPageSize={changePageSize}
        onPage={onPage}
        empty="No records match these filters."
      />
      <RecordDetails
        title={selected?.cells[1]}
        description={selected?.cells[0]}
        close={details.close}
        restoreFocus={details.restoreFocus}
        actions={
          selected && (
            <Button asChild>
              <DetailLink to={`/inventory/${selected.assetId}`}>
                Open Asset Record
              </DetailLink>
            </Button>
          )
        }
      >
        {selected && (
          <DetailSection
            title="Maintenance Summary"
            fields={summary.headers.slice(2).map((label, index) => ({
              label,
              value: selected.cells[index + 2],
            }))}
          />
        )}
      </RecordDetails>
    </section>
  );
}

function Utilization({
  data,
}: {
  data: Extract<AnalyticsReport, { view: "utilization" }>;
}) {
  const utilization = ({
    label,
    assigned,
    count,
  }: {
    label: string;
    assigned: number;
    count: number;
  }) => ({
    label,
    value: share(assigned, count),
    note: `${integer.format(assigned)} of ${integer.format(count)} assigned`,
  });
  return (
    <>
      <WorkflowMetrics
        label="Utilization metrics"
        cards={[
          {
            label: "Overall utilization rate",
            value: percent.format(share(data.assigned, data.total)),
            description: "Assigned / total",
            icon: Gauge,
          },
          {
            label: "Assigned assets",
            value: integer.format(data.assigned),
            description: "Active custody",
            icon: PackageCheck,
          },
          {
            label: "Available pool assets",
            value: integer.format(data.available),
            description: "Ready for assignment",
            icon: Archive,
          },
          {
            label: "Underutilized (>60d idle)",
            value: integer.format(data.idle),
            description: "Since registration or last return",
            icon: Hourglass,
          },
        ]}
      />
      <ReportChartGrid>
        <BarChart
          title="Utilization by Department"
          entries={data.departments.map(utilization)}
          color={positive}
          scale={1}
          format={percent.format}
          empty={emptyAssets}
        />
        <BarChart
          title="Utilization by Category"
          entries={data.categories.map(utilization)}
          color={primary}
          scale={1}
          format={percent.format}
          empty={emptyAssets}
        />
      </ReportChartGrid>
    </>
  );
}

function Maintenance({
  data,
  range,
}: {
  data: Extract<AnalyticsReport, { view: "maintenance" }>;
  range: string;
}) {
  const taskCount = data.preventive + data.corrective;
  return (
    <>
      <WorkflowMetrics
        label="Maintenance metrics"
        cards={[
          {
            label: "Total maintenance spend",
            value: compactCurrency.format(data.spend),
            description: "Recorded task costs",
            icon: DollarSign,
          },
          {
            label: "Avg repair turnaround",
            value: duration(data.averageDays),
            description: "Created to completed",
            icon: Clock3,
          },
          {
            label: "Completion rate",
            value: percent.format(share(data.completed, data.eligible)),
            description: "Of non-cancelled tasks",
            icon: CheckCircle2,
          },
          {
            label: "Preventive vs corrective",
            value: `${percent.format(share(data.preventive, taskCount))} / ${percent.format(share(data.corrective, taskCount))}`,
            description: "Task split",
            icon: Wrench,
          },
        ]}
      />
      <ReportChartGrid>
        <TrendChart
          title="Monthly Maintenance Cost Trends"
          detail={range}
          timeline={data.timeline}
          color={warning}
          money
          empty="No maintenance costs recorded in this range."
        />
        <BarChart
          title="Expenditure by Department"
          entries={data.expenditure.map(({ label, cost }) => ({
            label,
            value: cost,
          }))}
          color={warning}
          format={currency.format}
          empty="No maintenance tasks match these filters."
        />
      </ReportChartGrid>
    </>
  );
}

function Assignments({
  data,
  range,
}: {
  data: Extract<AnalyticsReport, { view: "assignments" }>;
  range: string;
}) {
  return (
    <>
      <WorkflowMetrics
        label="Assignment metrics"
        cards={[
          {
            label: "Assignments in period",
            value: integer.format(data.issued),
            description: "Issued to staff",
            icon: PackageCheck,
          },
          {
            label: "Returns completed",
            value: integer.format(data.returned),
            description: "Inspected and closed",
            icon: RotateCcw,
          },
          {
            label: "Overdue returns",
            value: integer.format(data.overdue),
            description: "Past expected date",
            icon: CircleAlert,
          },
          {
            label: "Avg custody duration",
            value: duration(data.averageDays),
            description: "Active and returned",
            icon: Clock3,
          },
        ]}
      />
      <ReportChartGrid>
        <TrendChart
          title="Assignment Trends"
          detail={range}
          timeline={data.timeline}
          color={primary}
          empty="No assignments in this range."
        />
        <BarChart
          title="Department Allocation"
          entries={data.rows.map(({ department, active }) => ({
            label: department,
            value: active,
          }))}
          color={primary}
          empty="No assignment records match these filters."
        />
      </ReportChartGrid>
    </>
  );
}

function Damage({
  data,
  range,
}: {
  data: Extract<AnalyticsReport, { view: "damage" }>;
  range: string;
}) {
  return (
    <>
      <WorkflowMetrics
        label="Damage and loss metrics"
        cards={[
          {
            label: "Reported damage incidents",
            value: integer.format(data.damage),
            description: "Selected period",
            icon: CircleAlert,
          },
          {
            label: "Total lost assets",
            value: integer.format(data.lost),
            description: "Confirmed missing",
            icon: SearchX,
          },
          {
            label: "Loss & damage rate",
            value: percent.format(share(data.affected, data.fleet)),
            description: "Of tracked fleet",
            icon: Gauge,
          },
          {
            label: "Est. financial impact",
            value: compactCurrency.format(data.impact),
            description: "Repair costs + lost asset purchase costs",
            icon: DollarSign,
          },
        ]}
      />
      <ReportChartGrid>
        <TrendChart
          title="Damage & Loss Monthly Trends"
          detail={range}
          timeline={data.timeline}
          color={danger}
          empty="No damage or loss incidents in this range."
        />
        <BarChart
          title="Incidents by Category"
          entries={data.categories.map(({ label, count }) => ({
            label,
            value: count,
          }))}
          color={danger}
          empty="No incidents match these filters."
        />
      </ReportChartGrid>
    </>
  );
}

function Licenses({
  data,
}: {
  data: Extract<AnalyticsReport, { view: "licenses" }>;
}) {
  const totals = data.rows.reduce(
    (sum, row) => ({
      seats: sum.seats + row.seats,
      assigned: sum.assigned + row.assigned,
      active: sum.active + (row.status === "active" ? row.seats : 0),
      expiring: sum.expiring + (row.status === "expiring" ? row.seats : 0),
      expired: sum.expired + (row.status === "expired" ? row.seats : 0),
    }),
    { seats: 0, assigned: 0, active: 0, expiring: 0, expired: 0 },
  );
  const software = new Map<string, { seats: number; assigned: number }>();
  for (const { name, seats, assigned } of data.rows) {
    const total = software.get(name) ?? { seats: 0, assigned: 0 };
    software.set(name, {
      seats: total.seats + seats,
      assigned: total.assigned + assigned,
    });
  }
  return (
    <>
      <WorkflowMetrics
        label="Software license metrics"
        cards={[
          {
            label: "Total license seats",
            value: integer.format(totals.seats),
            description: `${integer.format(totals.assigned)} assigned / ${integer.format(totals.seats - totals.assigned)} free`,
            icon: KeyRound,
          },
          {
            label: "License utilization rate",
            value: percent.format(share(totals.assigned, totals.seats)),
            description: "Seat allocation",
            icon: Gauge,
          },
          {
            label: "Expiring (≤30d)",
            value: integer.format(totals.expiring),
            description: "Seats due for renewal",
            icon: CalendarClock,
          },
          {
            label: "Expired seats",
            value: integer.format(totals.expired),
            description: `${integer.format(totals.expiring + totals.expired)} total flagged`,
            icon: CalendarX,
          },
        ]}
      />
      <ReportChartGrid compact>
        <BarChart
          title="Software-Wise License Utilization"
          color={primary}
          scale={1}
          format={percent.format}
          empty="No software licenses match these filters."
          entries={[...software].map(([label, { seats, assigned }]) => ({
            label,
            value: share(assigned, seats),
            note: `${integer.format(assigned)} of ${integer.format(seats)} seats assigned`,
          }))}
        />
        <DonutChart
          title="License Expiration Breakdown"
          unit="license seats"
          empty="No license seats match these filters."
          entries={[
            { label: "Active", count: totals.active, color: positive },
            { label: "Expiring ≤30d", count: totals.expiring, color: warning },
            { label: "Expired", count: totals.expired, color: danger },
          ]}
        />
      </ReportChartGrid>
    </>
  );
}

export function ReportsAnalytics({
  data,
  summary,
  selection,
  range,
  page,
  onPage,
}: {
  data: AnalyticsReport;
  summary: Summary;
  selection: ExportSelection<SummaryRow>;
  range: string;
  page: number;
  onPage: (page: number) => void;
}) {
  return (
    <>
      {data.view === "utilization" && <Utilization data={data} />}
      {data.view === "maintenance" && <Maintenance data={data} range={range} />}
      {data.view === "assignments" && <Assignments data={data} range={range} />}
      {data.view === "damage" && <Damage data={data} range={range} />}
      {data.view === "licenses" && <Licenses data={data} />}
      <AnalyticsSummaryTable
        summary={summary}
        selection={selection}
        page={page}
        onPage={onPage}
      />
    </>
  );
}
