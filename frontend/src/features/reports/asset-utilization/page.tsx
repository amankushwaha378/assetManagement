import { Archive, Gauge, Hourglass, PackageCheck } from "lucide-react";
import { BarChart, ReportChartGrid } from "../components/charts";
import { ReportMetrics } from "../components/metrics";
import { integer, percent, share } from "../lib/report-format";
import type { AnalyticsReport } from "../lib/reports.types";

const primary = "var(--primary)";
const positive = "var(--dash-available)";
const emptyAssets = "No assets match these filters.";

export default function AssetUtilization({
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
      <ReportMetrics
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
