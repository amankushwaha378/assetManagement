import { CircleAlert, DollarSign, Gauge, Wrench } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatStatus } from "@/lib/record-format";
import { WorkflowMetrics } from "@/shared/workflow-ui";
import { compactCurrency, integer, percent, share } from "../lib/report-format";
import type { ReportOverview } from "../lib/reports.types";
import {
  BarChart,
  CategoryDistribution,
  DonutChart,
  ReportChartGrid,
  TrendChart,
  reportChartHeight,
} from "./ReportCharts";

const statusColors: Record<string, string> = {
  ASSIGNED: "var(--dash-assigned)",
  AVAILABLE: "var(--dash-available)",
  UNDER_REPAIR: "var(--dash-warning)",
  RETIRED: "var(--dash-retired)",
  LOST: "var(--dash-lost)",
};

export function ReportsLoading({
  overview,
  compact,
}: {
  overview: boolean;
  compact: boolean;
}) {
  return (
    <div
      role="status"
      aria-label="Loading analytics"
      className="grid min-w-0 gap-4"
    >
      <div className="grid gap-px overflow-hidden rounded-md border bg-border @min-[26rem]/reports:grid-cols-2 @min-[52rem]/reports:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-26 rounded-none" />
        ))}
      </div>
      <ReportChartGrid compact={compact} wideFirst={overview}>
        {[0, 1].map((i) => (
          <Skeleton key={i} className={reportChartHeight} />
        ))}
      </ReportChartGrid>
      {overview && (
        <ReportChartGrid breakdown>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className={reportChartHeight} />
          ))}
        </ReportChartGrid>
      )}
    </div>
  );
}

export function ReportsOverview({
  data,
  range,
}: {
  data: ReportOverview;
  range: string;
}) {
  const assigned =
    data.statuses.find(({ status }) => status === "ASSIGNED")?.count ?? 0;
  return (
    <>
      <WorkflowMetrics
        label="Overview metrics"
        cards={[
          {
            label: "Total asset value",
            value: compactCurrency.format(data.assetValue),
            icon: DollarSign,
            description: `${integer.format(data.totalAssets)} tracked assets`,
          },
          {
            label: "Asset utilization rate",
            value: percent.format(share(assigned, data.totalAssets)),
            icon: Gauge,
            description: `${integer.format(assigned)} assigned`,
          },
          {
            label: "Total maintenance cost",
            value: compactCurrency.format(data.maintenanceCost),
            icon: Wrench,
            description: `${integer.format(data.maintenanceTasks)} tasks`,
          },
          {
            label: "Asset loss & damage rate",
            value: percent.format(data.incidentRate),
            icon: CircleAlert,
            description: `${integer.format(data.damageReports)} damage reports · ${integer.format(data.lossReports)} lost`,
          },
        ]}
      />
      <ReportChartGrid compact wideFirst>
        <TrendChart
          title="Asset Acquisition Trends"
          detail={`Monthly registrations · ${range}`}
          timeline={data.timeline.map(({ month, registrations }) => ({
            month,
            value: registrations,
          }))}
          color="var(--primary)"
          empty="No asset registrations in this range."
        />
        <DonutChart
          title="Asset Status Distribution"
          unit="tracked assets"
          empty="No assets match these filters."
          entries={[...data.statuses]
            .sort((a, b) => b.count - a.count)
            .map(({ status, count }) => ({
              label: formatStatus(status),
              count,
              color: statusColors[status] ?? "var(--muted-foreground)",
            }))}
        />
      </ReportChartGrid>
      <ReportChartGrid breakdown>
        <BarChart
          title="Assets by Department"
          detail="Top 6 by asset count"
          color="var(--primary)"
          empty="No assets match these filters."
          entries={data.departments.map(({ label, count }) => ({
            label,
            value: count,
          }))}
        />
        <TrendChart
          title="Maintenance Cost Trends"
          detail={`By task creation · ${range}`}
          timeline={data.timeline.map(({ month, maintenanceCost }) => ({
            month,
            value: maintenanceCost,
          }))}
          color="var(--dash-warning)"
          money
          empty="No maintenance costs recorded in this range."
        />
        <CategoryDistribution entries={data.categories} />
      </ReportChartGrid>
    </>
  );
}
