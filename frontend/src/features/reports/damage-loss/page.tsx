import { CircleAlert, DollarSign, Gauge, SearchX } from "lucide-react";
import { BarChart, ReportChartGrid, TrendChart } from "../components/charts";
import { ReportMetrics } from "../components/metrics";
import { compactCurrency, integer, percent, share } from "../lib/report-format";
import type { AnalyticsReport } from "../lib/reports.types";

const danger = "var(--dash-lost)";

export default function DamageLoss({
  data,
  range,
}: {
  data: Extract<AnalyticsReport, { view: "damage" }>;
  range: string;
}) {
  return (
    <>
      <ReportMetrics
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
