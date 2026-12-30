import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

type ReportMetric = {
  label: string;
  value: number | string;
  description?: ReactNode;
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
};

export function ReportMetrics({ label, cards }: { label: string; cards: ReportMetric[] }) {
  return (
    <section aria-label={label} className="@container min-w-0">
      <div className="grid auto-rows-fr gap-px overflow-hidden rounded-md border bg-border @min-[26rem]:grid-cols-2 @min-[52rem]:grid-cols-4">
        {cards.map(({ label, value, description, icon: Icon }) => (
          <div key={label} data-slot="metric-card" className="flex min-h-26 min-w-0 flex-col gap-2.5 bg-card px-4 py-3.5">
            <span className="dash-label flex items-center justify-between gap-2">
              {label}
              {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
            </span>
            <span className="my-auto grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] items-baseline gap-x-3">
              <span
                data-slot="metric-value"
                className={cn(
                  "font-heading text-2xl leading-[30px] font-semibold wrap-anywhere tabular-nums",
                  !description && "col-span-2",
                )}
              >
                {value}
              </span>
              {description && (
                <span data-slot="metric-description" className="dash-mono min-w-0 text-right wrap-anywhere">
                  {description}
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
