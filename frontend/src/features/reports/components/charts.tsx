import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { ChartTooltip } from "./chart-tooltip";
import { StatusDonut } from "./status-donut";
import { compactCurrency, currency, integer } from "../lib/report-format";
import type { ReportOverview, ReportPoint } from "../lib/reports.types";

const monthLabel = new Intl.DateTimeFormat(undefined, {
  month: "short",
  timeZone: "UTC",
});
const monthTitle = new Intl.DateTimeFormat(undefined, {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export const reportChartHeight = "h-72";

function ChartPanel({
  title,
  detail,
  children,
  compactHeader = false,
}: {
  title: string;
  detail?: string;
  children: ReactNode;
  compactHeader?: boolean;
}) {
  return (
    <section
      aria-label={title}
      data-slot="report-chart"
      className={cn(
        "dash-panel @container/chart grid grid-rows-[auto_minmax(0,1fr)] gap-3 p-4 sm:p-5",
        reportChartHeight,
        compactHeader
          ? "lg:grid-rows-[1.25rem_minmax(0,1fr)]"
          : "lg:grid-rows-[2.5rem_minmax(0,1fr)]",
      )}
    >
      <header className="min-w-0">
        <h2 className="dash-title">{title}</h2>
        {detail && (
          <p title={detail} className="truncate text-xs text-muted-foreground">
            {detail}
          </p>
        )}
      </header>
      <TooltipProvider delayDuration={120}>
        <div
          data-slot="report-chart-body"
          className="flex min-h-0 min-w-0 flex-col"
        >
          {children}
        </div>
      </TooltipProvider>
    </section>
  );
}

export function ReportChartGrid({
  children,
  breakdown = false,
  compact = false,
  wideFirst = false,
}: {
  children: ReactNode;
  breakdown?: boolean;
  compact?: boolean;
  wideFirst?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 gap-4",
        breakdown
          ? "@min-[46rem]/reports:grid-cols-2 @min-[56rem]/reports:grid-cols-3"
          : "@min-[46rem]/reports:grid-cols-2",
        wideFirst &&
          "@min-[64rem]/reports:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]",
        compact && "[&>*]:h-60",
      )}
    >
      {children}
    </div>
  );
}

function EmptyChart({ children }: { children: ReactNode }) {
  return (
    <p className="grid min-h-0 flex-1 place-items-center rounded-sm border border-dashed px-3 py-5 text-center text-xs text-muted-foreground">
      {children}
    </p>
  );
}

export function DonutChart({
  title,
  unit,
  entries,
  empty,
}: {
  title: string;
  unit: string;
  entries: { label: string; count: number; color: string }[];
  empty: string;
}) {
  const total = entries.reduce((sum, entry) => sum + entry.count, 0);
  return (
    <ChartPanel title={title} compactHeader>
      {total > 0 ? (
        <StatusDonut entries={entries} total={total} unit={unit} />
      ) : (
        <EmptyChart>{empty}</EmptyChart>
      )}
    </ChartPanel>
  );
}

export function TrendChart({
  title,
  detail,
  timeline,
  color,
  money = false,
  empty,
}: {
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
    x: ((index + 0.5) * 100) / timeline.length,
    y: 100 - (entry.value * 100) / (peak || 1),
    date: new Date(`${entry.month}-01T00:00:00Z`),
    value: entry.value,
  }));
  const path = points.map(({ x, y }) => `${x},${y}`).join(" ");

  return (
    <ChartPanel title={title} detail={detail}>
      {peak === 0 ? (
        <EmptyChart>{empty}</EmptyChart>
      ) : (
        <div
          className="relative grid min-h-0 min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] gap-x-2 gap-y-2"
          style={{ color }}
        >
          <div
            aria-hidden="true"
            className="flex flex-col justify-between pb-0.5 text-right font-mono text-[10px] leading-none text-muted-foreground"
          >
            <span>{format.format(peak)}</span>
            <span>{format.format(0)}</span>
          </div>
          <div className="relative min-h-0 min-w-0" data-slot="report-plot">
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="size-full overflow-visible"
            >
              {[0, 50, 100].map((y) => (
                <line
                  key={y}
                  x1="0"
                  x2="100"
                  y1={y}
                  y2={y}
                  stroke="var(--border)"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <polygon
                points={`${points[0].x},100 ${path} ${points.at(-1)!.x},100`}
                fill="currentColor"
                opacity="0.1"
              />
              <polyline
                points={path}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div
              className="absolute inset-0 grid"
              style={{
                gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))`,
              }}
            >
              {points.map(({ y, date, value }) => (
                <ChartTooltip
                  key={date.toISOString()}
                  label={monthTitle.format(date)}
                  value={precise.format(value)}
                  color={color}
                >
                  <button
                    type="button"
                    aria-label={monthTitle.format(date)}
                    className="group relative rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-1/2 hidden border-l border-dashed border-current/40 group-hover:block group-focus-visible:block group-data-[state=instant-open]:block group-data-[state=delayed-open]:block"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-current bg-card group-hover:scale-150 group-focus-visible:scale-150"
                      style={{ top: `${y}%` }}
                    />
                  </button>
                </ChartTooltip>
              ))}
            </div>
          </div>
          <div
            aria-hidden="true"
            className="col-start-2 grid text-center font-mono text-[10px] text-muted-foreground"
            style={{
              gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))`,
            }}
          >
            {points.map(({ date }, index) => (
              <span key={date.toISOString()}>
                {points.length <= 6 ||
                index === points.length - 1 ||
                (index % 2 === 0 && index < points.length - 2)
                  ? monthLabel.format(date)
                  : ""}
              </span>
            ))}
          </div>
        </div>
      )}
    </ChartPanel>
  );
}

export function BarChart({
  title,
  detail,
  entries,
  color,
  scale,
  format = integer.format,
  empty,
}: {
  title: string;
  detail?: string;
  entries: { label: string; value: number; note?: string }[];
  color: string;
  scale?: number;
  format?: (value: number) => string;
  empty: string;
}) {
  const maximum =
    scale ?? (Math.max(...entries.map(({ value }) => value), 0) || 1);
  return (
    <ChartPanel title={title} detail={detail}>
      {entries.length === 0 ? (
        <EmptyChart>{empty}</EmptyChart>
      ) : (
        <ol className="grid min-h-0 content-start gap-3 overflow-y-auto pr-1">
          {entries.map(({ label, value, note }, index) => (
            <li key={`${label}-${index}`}>
              <ChartTooltip
                label={label}
                value={format(value)}
                detail={note}
                color={color}
              >
                <button
                  type="button"
                  className="grid w-full gap-1.5 rounded-sm px-1 py-0.5 text-left hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="min-w-0 wrap-anywhere">{label}</span>
                    <span className="dash-mono max-w-1/2 text-right wrap-anywhere">
                      {format(value)}
                      {note && <> · {note}</>}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                  >
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${(value / maximum) * 100}%`,
                        background: color,
                      }}
                    />
                  </span>
                </button>
              </ChartTooltip>
            </li>
          ))}
        </ol>
      )}
    </ChartPanel>
  );
}

export function CategoryDistribution({
  entries,
}: {
  entries: ReportOverview["categories"];
}) {
  const maximum = Math.max(...entries.map(({ count }) => count), 1);
  const color = "var(--dash-available)";
  return (
    <ChartPanel title="Distribution by Category" detail="Top 6 by asset count">
      {entries.length === 0 ? (
        <EmptyChart>No assets match these filters.</EmptyChart>
      ) : (
        <ol
          className="grid min-h-0 flex-1 gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${entries.length}, minmax(0, 1fr))`,
          }}
        >
          {entries.map(({ label, count }, index) => (
            <li key={`${label}-${index}`} className="min-h-0 min-w-0">
              <ChartTooltip
                label={label}
                value={integer.format(count)}
                detail="assets"
                color={color}
              >
                <button
                  type="button"
                  className="grid size-full grid-rows-[minmax(0,1fr)_1.75rem] gap-2 rounded-sm text-center hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="flex min-h-0 min-w-0 flex-col justify-end gap-1 border-b">
                    <span className="dash-mono">{integer.format(count)}</span>
                    <span
                      aria-hidden="true"
                      className="mx-auto w-3/4 max-w-10 rounded-t-sm"
                      style={{
                        height: `${(count / maximum) * 78}%`,
                        background: color,
                      }}
                    />
                  </span>
                  <span className="line-clamp-2 text-[11px] wrap-anywhere text-muted-foreground">
                    {label}
                  </span>
                </button>
              </ChartTooltip>
            </li>
          ))}
        </ol>
      )}
    </ChartPanel>
  );
}
