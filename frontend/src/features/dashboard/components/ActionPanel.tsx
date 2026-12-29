import {
  ArrowLeftRight, ChevronRight, Clock3, FileWarning, IdCard, PackageCheck, RotateCcw,
  ShieldCheck, TriangleAlert, Wrench, type LucideIcon,
} from "lucide-react";
import { Tabs } from "radix-ui";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { cn } from "@/lib/utils";
import { DashStatus } from "@/shared/stitch-status";
import { number } from "../lib/dashboard-format";
import type { DashboardMetrics, DashboardQueues } from "../lib/dashboard.types";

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
