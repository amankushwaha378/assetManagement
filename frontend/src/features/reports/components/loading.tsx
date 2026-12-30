import { Skeleton } from "@/components/ui/skeleton";
import { ReportChartGrid, reportChartHeight } from "./charts";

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
