import { Archive, IdCard, KeyRound, Users, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { number } from "../lib/dashboard-format";
import type { DashboardMetrics } from "../lib/dashboard.types";

const percent = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
});
const statusColors = {
  AVAILABLE: "var(--dash-available)",
  ASSIGNED: "var(--dash-assigned)",
  UNDER_REPAIR: "var(--dash-warning)",
  RETIRED: "var(--dash-retired)",
  LOST: "var(--dash-lost)",
};

export function MetricCards({ metrics }: { metrics: DashboardMetrics }) {
  const { assets, people, licenses, assignments } = metrics;
  const available = assets.byStatus.AVAILABLE ?? 0;
  const assigned = assets.byStatus.ASSIGNED ?? 0;
  const underRepair = assets.byStatus.UNDER_REPAIR ?? 0;
  const cards = [
    {
      title: "Assets tracked",
      value: assets.totalCount,
      icon: Archive,
      detail:
        number.format(available) +
        " available · " +
        number.format(assigned) +
        " assigned",
      to: "/inventory",
    },
    people
      ? {
          title: "Active people",
          value: people.active,
          icon: Users,
          detail: "Active user accounts",
          to: "/admin/users?isActive=true",
        }
      : {
          title: "Active assignments",
          value: assignments.active,
          icon: IdCard,
          detail: number.format(assignments.unconfirmed) + " awaiting receipt",
          to: "/assignments?status=active",
        },
    {
      title: "Unused software seats",
      value: Math.max(0, licenses.totalSeats - licenses.seatsUsed),
      icon: KeyRound,
      detail:
        number.format(licenses.totalLicenses) +
        (licenses.totalLicenses === 1
          ? " software license"
          : " software licenses"),
      to: "/licenses",
      warning: true,
    },
    {
      title: "Assets under repair",
      value: underRepair,
      icon: Wrench,
      detail: `${percent.format(assets.totalCount ? underRepair / assets.totalCount : 0)} of tracked assets`,
      to: "/inventory?status=UNDER_REPAIR",
      warning: true,
    },
  ];

  return (
    <section
      aria-label="Key metrics"
      className="grid gap-3 @min-[24rem]/dashboard:grid-cols-2 @min-[55rem]/dashboard:grid-cols-4 sm:gap-4"
    >
      {cards.map(({ title, value, icon: Icon, detail, to, warning }, index) => (
        <Link
          key={title}
          to={to}
          className="dash-panel flex min-w-0 flex-col justify-between gap-3 p-4 outline-none transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm leading-tight font-medium text-muted-foreground">
              {title}
            </h2>
            <Icon
              aria-hidden="true"
              className={cn(
                "size-[18px] shrink-0",
                warning ? "text-[var(--dash-warning)]" : "text-primary",
              )}
            />
          </div>
          <div className="grid gap-1.5">
            <p className="font-heading text-[2rem] leading-none font-semibold tracking-tight tabular-nums">
              {number.format(value)}
            </p>
            {index === 0 && (
              <div
                className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-muted"
                aria-hidden="true"
              >
                {Object.entries(statusColors).map(([status, color]) => {
                  const count = assets.byStatus[status] ?? 0;
                  return (
                    count > 0 && (
                      <span
                        key={status}
                        style={{ backgroundColor: color, flex: count }}
                      />
                    )
                  );
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground">{detail}</p>
          </div>
        </Link>
      ))}
    </section>
  );
}
