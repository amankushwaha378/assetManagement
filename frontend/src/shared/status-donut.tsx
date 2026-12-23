import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { ChartTooltip } from "@/shared/chart-tooltip";

const integer = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
});

export function StatusDonut({
  entries,
  total,
  unit,
  center,
  showPercentages = false,
  stackWhenNarrow = false,
}: {
  entries: { label: string; count: number; color: string; to?: string }[];
  total: number;
  unit: string;
  center?: { label: string; value: string; description: string };
  showPercentages?: boolean;
  stackWhenNarrow?: boolean;
}) {
  const segments = entries.map((entry) => {
    const fraction = total > 0 ? entry.count / total : 0;
    const percentage = percent.format(fraction);
    return {
      ...entry,
      fraction,
      percentage,
      color: `color-mix(in srgb, ${entry.color} 68%, var(--muted-foreground))`,
    };
  });
  let position = 0;
  const arcs = segments
    .filter(({ fraction }) => fraction > 0)
    .map((entry) => {
      const length = entry.fraction * 100;
      const offset = position;
      position += length;
      return { ...entry, length, offset };
    });
  const detail = (percentage: string) => `${percentage} of ${unit}`;

  return (
    <div className="@container/donut flex min-h-0 min-w-0 flex-1 flex-col">
      <div
        className={cn(
          "flex min-h-0 min-w-0 flex-1 items-center justify-center gap-3 @min-[22rem]/donut:gap-5",
          stackWhenNarrow && "flex-col @min-[21rem]/donut:flex-row",
        )}
      >
        <div
          data-slot="donut-ring"
          className="relative size-27 shrink-0 @min-[18rem]/donut:size-32 @min-[22rem]/donut:size-40"
        >
          <svg
            className="block size-full"
            viewBox="0 0 160 160"
            role="img"
            aria-label={
              center?.description ?? `${integer.format(total)} ${unit} total`
            }
          >
            <circle
              cx="80"
              cy="80"
              r="75"
              fill="none"
              stroke="var(--border)"
              strokeWidth="9"
            />
            <g transform="rotate(-90 80 80)">
              {arcs.map(
                ({ label, count, percentage, color, length, offset }) => (
                  <ChartTooltip
                    key={label}
                    label={label}
                    value={integer.format(count)}
                    detail={detail(percentage)}
                    color={color}
                  >
                    <circle
                      cx="80"
                      cy="80"
                      r="75"
                      fill="none"
                      pathLength="100"
                      stroke={color}
                      strokeWidth="9"
                      strokeDasharray={`${length} 100`}
                      strokeDashoffset={-offset}
                      className="hover:stroke-[12] data-[state=instant-open]:stroke-[12] data-[state=delayed-open]:stroke-[12]"
                    />
                  </ChartTooltip>
                ),
              )}
            </g>
          </svg>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid content-center justify-items-center gap-0.5 text-center"
          >
            <span className="font-mono text-base leading-none font-semibold tabular-nums @min-[22rem]/donut:text-xl">
              {center?.value ?? integer.format(total)}
            </span>
            <span className="text-[11px] leading-4 text-muted-foreground">
              {center?.label ?? "Total"}
            </span>
          </div>
        </div>
        <dl
          data-slot="donut-legend"
          className={cn(
            "grid max-h-full max-w-44 min-w-0 flex-1 gap-2 overflow-y-auto text-xs",
            stackWhenNarrow && "w-full max-w-none @min-[21rem]/donut:max-w-44",
          )}
        >
          {segments.map(({ label, count, color, percentage, to }) => (
            <div
              key={label}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
            >
              <dt className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-xs"
                  style={{ backgroundColor: color }}
                />
                {to ? (
                  <Link
                    to={to}
                    className="rounded-xs hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {label}
                  </Link>
                ) : (
                  <ChartTooltip
                    label={label}
                    value={integer.format(count)}
                    detail={detail(percentage)}
                    color={color}
                  >
                    <button
                      type="button"
                      className="min-w-0 rounded-xs text-left wrap-anywhere hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {label}
                    </button>
                  </ChartTooltip>
                )}
              </dt>
              <dd className="text-right font-mono whitespace-nowrap tabular-nums">
                {integer.format(count)}
                {showPercentages && (
                  <>
                    {" "}
                    ·{" "}
                    <span className="text-muted-foreground">{percentage}</span>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
