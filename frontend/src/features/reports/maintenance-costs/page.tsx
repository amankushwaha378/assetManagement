import { CheckCircle2, Clock3, DollarSign, Wrench } from "lucide-react";
import { BarChart, ReportChartGrid, TrendChart } from "../components/charts";
import { ReportMetrics } from "../components/metrics";
import { compactCurrency, currency, duration, percent, share } from "../lib/report-format";
import type { AnalyticsReport } from "../lib/reports.types";

const warning = "var(--dash-warning)";

export default function MaintenanceCosts({
  data,
  range,
}: {
  data: Extract<AnalyticsReport, { view: "maintenance" }>;
  range: string;
}) {
  const taskCount = data.preventive + data.corrective;
  return (
    <>
      <ReportMetrics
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
