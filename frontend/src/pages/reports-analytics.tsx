import { useMemo } from "react";
import type { ExportSelection } from "@/shared/export-selection";
import { TablePanelHeader } from "@/components/ui/table";
import type { ColumnDef } from "@tanstack/react-table";
import { Archive, CalendarClock, CalendarX, CheckCircle2, CircleAlert, Clock3, DollarSign, Gauge, Hourglass, KeyRound, PackageCheck, RotateCcw, SearchX, Wrench } from "lucide-react";
import type { AnalyticsReport } from "@/services/report-analytics";
import { formatStatus } from "@/shared/asset-ui";
import { DataTable } from "@/shared/data-table";
import { DetailLink } from "@/shared/detail-navigation";
import { DashStatus } from "@/shared/stitch-status";
import { useTablePageSize } from "@/shared/table-pagination";
import { WorkflowMetrics } from "@/shared/workflow-ui";
import { BarChart, DonutChart, ReportChartGrid, TrendChart, compactCurrency, currency, integer, percent, share } from "./reports-overview";

const warning = "var(--dash-warning)";
const primary = "var(--primary)";
const positive = "var(--dash-available)";
const danger = "var(--dash-lost)";
const emptyAssets = "No assets match these filters.";
const days = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const duration = (value: number | null) => value === null ? "—" : `${days.format(value)} days`;

interface SummaryRow {
  id: string;
  cells: string[];
  assetId?: number;
  tone?: "positive" | "info" | "warning" | "danger" | "neutral";
}

interface Summary {
  title: string;
  headers: string[];
  rows: SummaryRow[];
  detail?: string;
}

export function reportSummary(data: AnalyticsReport): Summary {
  switch (data.view) {
    case "utilization": return {
      title: "Department-Wise Utilization Summary",
      headers: ["Department", "Total Assets", "Assigned", "Available", "Utilization Rate"],
      rows: data.departments.map(({ id, label, count, assigned, available }) => ({ id, cells: [label, String(count), String(assigned), String(available), percent.format(share(assigned, count))] })),
    };
    case "maintenance": return {
      title: "Assets with Recurring Maintenance Issues", detail: "2 or more tickets",
      headers: ["Asset Tag", "Model", "Department", "Tickets", "Total Cost", "Status"],
      rows: data.recurring.map(({ id, tag, model, department, tickets, cost, status }) => ({
        id: String(id), assetId: id, cells: [tag, model, department, String(tickets), currency.format(cost), formatStatus(status)],
        tone: status === "UNDER_REPAIR" ? "warning" : status === "AVAILABLE" ? "positive" : status === "ASSIGNED" ? "info" : "neutral",
      })),
    };
    case "assignments": return {
      title: "Department Custody & Overdue Summary",
      headers: ["Department", "Active Custody", "Avg Custody (Days)", "Overdue Returns"],
      rows: data.rows.map(({ id, department, active, averageDays, overdue }) => ({ id, cells: [department, String(active), averageDays === null ? "—" : days.format(averageDays), String(overdue)] })),
    };
    case "damage": return {
      title: "Department Damage & Financial Impact",
      headers: ["Department", "Damage Incidents", "Lost Assets", "Est. Financial Impact"],
      rows: data.rows.map(({ id, department, damage, lost, impact }) => ({ id, cells: [department, String(damage), String(lost), currency.format(impact)] })),
    };
    case "licenses": return {
      title: "License Seat & Expiration Summary",
      headers: ["Software Name", "Total Seats", "Seats Used", "Available Seats", "Expiry Date", "Status"],
      rows: data.rows.map(({ id, name, seats, assigned, expiry, status }) => ({
        id: String(id), cells: [name, String(seats), String(assigned), String(seats - assigned), expiry ?? "No expiry", formatStatus(status.toUpperCase())],
        tone: status === "expired" ? "danger" : status === "expiring" ? "warning" : "positive",
      })),
    };
  }
}

export function analyticsCount(data: AnalyticsReport) {
  switch (data.view) {
    case "utilization": return [data.total, "assets"] as const;
    case "maintenance": return [data.preventive + data.corrective, "tasks"] as const;
    case "assignments": return [data.issued, "assignments"] as const;
    case "damage": return [data.damage + data.lost, "incidents"] as const;
    case "licenses": return [data.rows.length, "licenses"] as const;
  }
}

function AnalyticsSummaryTable({ summary, selection, page, onPage }: { summary: Summary; selection: ExportSelection<SummaryRow>; page: number; onPage: (page: number) => void }) {
  const { pageSize, changePageSize } = useTablePageSize(onPage);
  const pages = Math.ceil(summary.rows.length / pageSize);
  const current = Math.min(page, Math.max(1, pages));
  const columns = useMemo<ColumnDef<SummaryRow>[]>(() => summary.headers.map((header, index) => ({
    id: header,
    header,
    cell: ({ row: { original } }) => {
      const value = original.cells[index];
      if (index === 0 && original.assetId) return <DetailLink to={`/inventory/${original.assetId}`} className="font-mono text-xs text-primary hover:underline">{value}</DetailLink>;
      if (header === "Status" && original.tone) return <DashStatus tone={original.tone} label={value} />;
      return <span className="text-xs tabular-nums">{value}</span>;
    },
  })), [summary.headers]);
  return <section aria-label={summary.title} className="dash-panel overflow-hidden">
    <TablePanelHeader title={summary.title}>
      {summary.detail && <span className="dash-mono">{summary.detail}</span>}
    </TablePanelHeader>
    <DataTable caption={summary.title} embedded columns={columns} rows={summary.rows.slice((current - 1) * pageSize, current * pageSize)} rowId={(row) => row.id}
      selection={selection}
      page={current} pages={pages} total={summary.rows.length}
      pageSize={pageSize} onPageSize={changePageSize}
      onPage={onPage} empty="No records match these filters." />
  </section>;
}

function Utilization({ data }: { data: Extract<AnalyticsReport, { view: "utilization" }> }) {
  const utilization = ({ label, assigned, count }: { label: string; assigned: number; count: number }) => ({ label, value: share(assigned, count) });
  return <>
    <WorkflowMetrics label="Utilization metrics" cards={[
      { label: "Overall utilization rate", value: percent.format(share(data.assigned, data.total)), description: "Assigned / total", icon: Gauge },
      { label: "Assigned assets", value: integer.format(data.assigned), description: "Active custody", icon: PackageCheck },
      { label: "Available pool assets", value: integer.format(data.available), description: "Ready for assignment", icon: Archive },
      { label: "Underutilized (>60d idle)", value: integer.format(data.idle), description: "Since registration or last return", icon: Hourglass },
    ]} />
    <ReportChartGrid>
      <BarChart title="Utilization by Department" entries={data.departments.map(utilization)} color={positive} scale={1} format={percent.format} empty={emptyAssets} />
      <BarChart title="Utilization by Category" entries={data.categories.map(utilization)} color={primary} scale={1} format={percent.format} empty={emptyAssets} />
    </ReportChartGrid>
  </>;
}

function Maintenance({ data, range }: { data: Extract<AnalyticsReport, { view: "maintenance" }>; range: string }) {
  const taskCount = data.preventive + data.corrective;
  return <>
    <WorkflowMetrics label="Maintenance metrics" cards={[
      { label: "Total maintenance spend", value: compactCurrency.format(data.spend), description: "Recorded task costs", icon: DollarSign },
      { label: "Avg repair turnaround", value: duration(data.averageDays), description: "Created to completed", icon: Clock3 },
      { label: "Completion rate", value: percent.format(share(data.completed, data.eligible)), description: "Of non-cancelled tasks", icon: CheckCircle2 },
      { label: "Preventive vs corrective", value: `${percent.format(share(data.preventive, taskCount))} / ${percent.format(share(data.corrective, taskCount))}`, description: "Task split", icon: Wrench },
    ]} />
    <ReportChartGrid>
      <TrendChart title="Monthly Maintenance Cost Trends" detail={range} timeline={data.timeline} color={warning} money empty="No maintenance costs recorded in this range." />
      <BarChart title="Expenditure by Department" entries={data.expenditure.map(({ label, cost }) => ({ label, value: cost }))}
        color={warning} format={currency.format} empty="No maintenance tasks match these filters." />
    </ReportChartGrid>
  </>;
}

function Assignments({ data, range }: { data: Extract<AnalyticsReport, { view: "assignments" }>; range: string }) {
  return <>
    <WorkflowMetrics label="Assignment metrics" cards={[
      { label: "Assignments in period", value: integer.format(data.issued), description: "Issued to staff", icon: PackageCheck },
      { label: "Returns completed", value: integer.format(data.returned), description: "Inspected and closed", icon: RotateCcw },
      { label: "Overdue returns", value: integer.format(data.overdue), description: "Past expected date", icon: CircleAlert },
      { label: "Avg custody duration", value: duration(data.averageDays), description: "Active and returned", icon: Clock3 },
    ]} />
    <ReportChartGrid>
      <TrendChart title="Assignment Trends" detail={range} timeline={data.timeline} color={primary} empty="No assignments in this range." />
      <BarChart title="Department Allocation" entries={data.rows.map(({ department, active }) => ({ label: department, value: active }))}
        color={primary} empty="No assignment records match these filters." />
    </ReportChartGrid>
  </>;
}

function Damage({ data, range }: { data: Extract<AnalyticsReport, { view: "damage" }>; range: string }) {
  return <>
    <WorkflowMetrics label="Damage and loss metrics" cards={[
      { label: "Reported damage incidents", value: integer.format(data.damage), description: "Selected period", icon: CircleAlert },
      { label: "Total lost assets", value: integer.format(data.lost), description: "Confirmed missing", icon: SearchX },
      { label: "Loss & damage rate", value: percent.format(share(data.affected, data.fleet)), description: "Of tracked fleet", icon: Gauge },
      { label: "Est. financial impact", value: compactCurrency.format(data.impact), description: "Repair costs + lost asset purchase costs", icon: DollarSign },
    ]} />
    <ReportChartGrid>
      <TrendChart title="Damage & Loss Monthly Trends" detail={range} timeline={data.timeline} color={danger} empty="No damage or loss incidents in this range." />
      <BarChart title="Incidents by Category" entries={data.categories.map(({ label, count }) => ({ label, value: count }))}
        color={danger} empty="No incidents match these filters." />
    </ReportChartGrid>
  </>;
}

function Licenses({ data }: { data: Extract<AnalyticsReport, { view: "licenses" }> }) {
  const totals = data.rows.reduce((sum, row) => ({
    seats: sum.seats + row.seats, assigned: sum.assigned + row.assigned,
    active: sum.active + (row.status === "active" ? row.seats : 0),
    expiring: sum.expiring + (row.status === "expiring" ? row.seats : 0),
    expired: sum.expired + (row.status === "expired" ? row.seats : 0),
  }), { seats: 0, assigned: 0, active: 0, expiring: 0, expired: 0 });
  const software = new Map<string, { seats: number; assigned: number }>();
  for (const { name, seats, assigned } of data.rows) {
    const total = software.get(name) ?? { seats: 0, assigned: 0 };
    software.set(name, { seats: total.seats + seats, assigned: total.assigned + assigned });
  }
  return <>
    <WorkflowMetrics label="Software license metrics" cards={[
      { label: "Total license seats", value: integer.format(totals.seats), description: `${integer.format(totals.assigned)} assigned / ${integer.format(totals.seats - totals.assigned)} free`, icon: KeyRound },
      { label: "License utilization rate", value: percent.format(share(totals.assigned, totals.seats)), description: "Seat allocation", icon: Gauge },
      { label: "Expiring (≤30d)", value: integer.format(totals.expiring), description: "Seats due for renewal", icon: CalendarClock },
      { label: "Expired seats", value: integer.format(totals.expired), description: `${integer.format(totals.expiring + totals.expired)} total flagged`, icon: CalendarX },
    ]} />
    <ReportChartGrid compact>
      <BarChart title="Software-Wise License Utilization" color={primary} scale={1} format={percent.format} empty="No software licenses match these filters."
        entries={[...software].map(([label, { seats, assigned }]) => ({ label, value: share(assigned, seats), note: `${integer.format(assigned)}/${integer.format(seats)}` }))} />
      <DonutChart title="License Expiration Breakdown" unit="license seats" empty="No license seats match these filters." entries={[
        { label: "Active", count: totals.active, color: positive },
        { label: "Expiring ≤30d", count: totals.expiring, color: warning },
        { label: "Expired", count: totals.expired, color: danger },
      ]} />
    </ReportChartGrid>
  </>;
}

export function ReportsAnalytics({ data, summary, selection, range, page, onPage }: { data: AnalyticsReport; summary: Summary; selection: ExportSelection<SummaryRow>; range: string; page: number; onPage: (page: number) => void }) {
  return <>
    {data.view === "utilization" && <Utilization data={data} />}
    {data.view === "maintenance" && <Maintenance data={data} range={range} />}
    {data.view === "assignments" && <Assignments data={data} range={range} />}
    {data.view === "damage" && <Damage data={data} range={range} />}
    {data.view === "licenses" && <Licenses data={data} />}
    <AnalyticsSummaryTable summary={summary} selection={selection} page={page} onPage={onPage} />
  </>;
}
