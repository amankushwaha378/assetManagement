import { CircleAlert, Clock3, PackageCheck, RotateCcw } from "lucide-react";
import { BarChart, ReportChartGrid, TrendChart } from "../components/charts";
import { ReportMetrics } from "../components/metrics";
import { duration, integer } from "../lib/report-format";
import type { AnalyticsReport } from "../lib/reports.types";

const primary = "var(--primary)";

export default function AssignmentsReturns({
  data,
  range,
}: {
  data: Extract<AnalyticsReport, { view: "assignments" }>;
  range: string;
}) {
  return (
    <>
      <ReportMetrics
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
