import { CalendarClock, CalendarX, Gauge, KeyRound } from "lucide-react";
import { BarChart, DonutChart, ReportChartGrid } from "../components/charts";
import { ReportMetrics } from "../components/metrics";
import { integer, percent, share } from "../lib/report-format";
import type { AnalyticsReport } from "../lib/reports.types";

const warning = "var(--dash-warning)";
const primary = "var(--primary)";
const positive = "var(--dash-available)";
const danger = "var(--dash-lost)";

export default function SoftwareLicenses({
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
      <ReportMetrics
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
            label: "Expiring (Γëñ30d)",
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
            { label: "Expiring Γëñ30d", count: totals.expiring, color: warning },
            { label: "Expired", count: totals.expired, color: danger },
          ]}
        />
      </ReportChartGrid>
    </>
  );
}
