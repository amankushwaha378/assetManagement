import { formatDistanceToNow } from "date-fns";
import {
  Archive,
  ArrowLeftRight,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Eye,
  FileWarning,
  IdCard,
  KeyRound,
  PackageCheck,
  PackagePlus,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Tabs } from "radix-ui";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatStatus } from "@/lib/record-format";
import { useUrlFilter } from "@/lib/use-url-filter";
import { cn } from "@/lib/utils";
import type { AuditEvent } from "@/features/audit/api/audit";
import {
  assetModel,
  AuditEventDetails,
} from "@/features/audit/components/audit-event-details";
import { useRowDetails } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import type { DashboardMetrics, DashboardQueues } from "../api/dashboard";

const number = new Intl.NumberFormat();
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

export function KpiStrip({ metrics }: { metrics: DashboardMetrics }) {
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

type ActionItem = {
  label: string;
  count: number;
  icon: LucideIcon;
  tone: "warning" | "danger" | "info";
  to: string;
  description?: string;
};

const toneClasses = {
  warning: "bg-[var(--warning-surface)] text-[var(--warning-text)]",
  danger: "bg-[var(--danger-surface)] text-[var(--danger-text)]",
  info: "bg-[var(--info-surface)] text-[var(--info-text)]",
};

export function ActionPanel({
  metrics,
  queue,
}: {
  metrics: DashboardMetrics;
  queue: DashboardQueues;
}) {
  const [view, setView] = useUrlFilter<string>(
    "view",
    ["attention", "risks"],
    "attention",
  );
  const { assignments, requests, maintenance, assets } = metrics;
  const attention: ActionItem[] = [
    {
      label: "Overdue assignments",
      count: assignments.overdue,
      icon: Clock3,
      tone: "danger",
      to: "/assignments?status=overdue",
    },
    {
      label: "Assignments awaiting receipt",
      count: assignments.unconfirmed,
      icon: IdCard,
      tone: "warning",
      to: "/assignments?status=receipt",
    },
    {
      label: "Requests awaiting fulfillment",
      count: requests.approved,
      icon: PackageCheck,
      tone: "info",
      to: "/requests?status=APPROVED",
    },
    {
      label: "Open returns",
      count: queue.pendingReturns,
      icon: RotateCcw,
      tone: "warning",
      to: "/returns?status=open",
    },
    {
      label: "Open maintenance tasks",
      count: maintenance.pending + maintenance.inProgress,
      icon: Wrench,
      tone: "warning",
      to: "/maintenance?status=open",
    },
    {
      label: "Pending transfers",
      count: queue.pendingTransfers,
      icon: ArrowLeftRight,
      tone: "info",
      to: "/transfers?status=PENDING",
    },
  ];
  const risks: ActionItem[] = [
    {
      label: "Damage or loss reports awaiting review",
      count: queue.pendingDamageReports,
      icon: FileWarning,
      tone: "danger",
      to: "/maintenance?tab=damage&reportStatus=PENDING",
      description: "Review reported incidents and decide the next step.",
    },
    {
      label: "Assets marked lost",
      count: assets.byStatus.LOST ?? 0,
      icon: TriangleAlert,
      tone: "danger",
      to: "/inventory?status=LOST",
      description: "Review missing assets and their last recorded custody.",
    },
    {
      label: "Warranties ending soon",
      count: assets.expiringWarrantyCount ?? 0,
      icon: ShieldCheck,
      tone: "warning",
      to: "/inventory?warranty=EXPIRING_30_DAYS",
      description: "Coverage ends within the next 30 days.",
    },
  ];
  const tabs = [
    {
      id: "attention",
      label: "Needs attention",
      tone: "info",
      items: attention.filter(({ count }) => count > 0),
      empty: "No open action items.",
    },
    {
      id: "risks",
      label: "Risks to look at",
      tone: "danger",
      items: risks.filter(({ count }) => count > 0),
      empty: "No risks to review.",
    },
  ] as const;

  return (
    <Tabs.Root
      value={view}
      onValueChange={setView}
      className="dash-panel"
      aria-label="Action items"
    >
      <Tabs.List
        aria-label="Action item views"
        className="workflow-tab-bar gap-0 px-2 pt-1 sm:px-3"
      >
        {tabs.map(({ id, label, items, tone }) => (
          <Tabs.Trigger
            key={id}
            value={id}
            className="workflow-tab px-2 text-xs sm:px-3 sm:text-sm"
          >
            {label}
            <DashStatus label={number.format(items.length)} tone={tone} />
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map(({ id, items, empty }) => (
        <Tabs.Content key={id} value={id}>
          {items.length ? (
            <ul className="divide-y">
              {items.map(
                ({ label, count, icon: Icon, tone, to, description }) => (
                  <li key={label}>
                    <Link
                      to={to}
                      className="group flex min-w-0 items-center gap-3 px-3.5 py-3.5 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5"
                    >
                      <span
                        className={cn(
                          "grid size-7 shrink-0 place-items-center rounded-full",
                          toneClasses[tone],
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm leading-snug font-medium">
                          {label}
                        </span>
                        {description && (
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {description}
                          </span>
                        )}
                      </span>
                      <Badge variant={tone} className="tabular-nums">
                        {number.format(count)}
                      </Badge>
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ),
              )}
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              {empty}
            </p>
          )}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

const activityIcons: Record<string, LucideIcon> = {
  CREATED: PackagePlus,
  ASSIGNED: IdCard,
  RETURNED: RotateCcw,
  TRANSFERRED: ArrowLeftRight,
  REPAIRED: Wrench,
  DAMAGED: FileWarning,
  REPORTED_LOST: TriangleAlert,
  RETIRED: Archive,
};

const activityDate = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});

export function ActivityPanel({ events }: { events: AuditEvent[] }) {
  const { id, open, close, restoreFocus } = useRowDetails();
  return (
    <section
      className="dash-panel"
      aria-labelledby="dashboard-activity-heading"
    >
      <header className="dash-panel-header px-3.5 sm:px-5">
        <h2
          id="dashboard-activity-heading"
          className="font-heading text-lg leading-tight font-semibold"
        >
          Recent activity
        </h2>
        <Link
          to="/audit"
          className={cn(
            buttonVariants({ variant: "link", size: "sm" }),
            "px-0",
          )}
        >
          Audit log
        </Link>
      </header>
      {events.length ? (
        <ul className="divide-y">
          {events.map((event) => {
            const Icon = activityIcons[event.eventType] ?? ClipboardCheck;
            const tag = event.assetTag;
            const date = new Date(event.createdAt);
            const label = formatStatus(event.eventType);
            return (
              <li
                key={event.id}
                className="flex min-w-0 items-center gap-3 px-3.5 py-3.5 sm:px-5"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm leading-snug font-semibold"
                    title={event.description || undefined}
                  >
                    {assetModel(event)}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {label}
                    </span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap gap-x-1 text-xs text-muted-foreground">
                    <span className="wrap-anywhere">{event.actorName}</span>
                    <span aria-hidden="true">·</span>
                    <time
                      dateTime={event.createdAt}
                      title={activityDate.format(date)}
                    >
                      {formatDistanceToNow(date, { addSuffix: true })}
                    </time>
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground pointer-coarse:size-11"
                  aria-label={
                    "View " + label.toLowerCase() + " activity for " + tag
                  }
                  aria-haspopup="dialog"
                  title={`View audit event for ${tag}`}
                  onClick={(click) => open(click, event.id)}
                >
                  <Eye className="size-4" aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">
          No recent asset activity.
        </p>
      )}
      <AuditEventDetails
        event={events.find((event) => event.id === id)}
        close={close}
        restoreFocus={restoreFocus}
      />
    </section>
  );
}
