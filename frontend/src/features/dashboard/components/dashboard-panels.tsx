import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  ClipboardClock,
  Clock3,
  IdCard,
  Wrench,
} from "lucide-react";
import { Tabs } from "radix-ui";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { StatusDonut } from "@/shared/status-donut";
import { DashStatus } from "@/shared/stitch-status";
import { WorkflowMetrics } from "@/shared/workflow-ui";
import type { Activity } from "@/services/assets";
import {
  queuePreview,
  shortDate,
  type DashboardMetrics,
  type QueueItem,
  type QueueTab,
  type Task,
} from "@/features/dashboard/api/dashboard";
import { approvalsQueuePath } from "@/features/requests/requests";
import { cn } from "@/lib/utils";

const number = new Intl.NumberFormat();
const percent = (value: number, total: number) =>
  total ? (value / total) * 100 : 0;
const displayPercent = (value: number) => `${value.toFixed(1)}%`;
const tones = {
  primary: "var(--primary)",
  positive: "var(--dash-available)",
  info: "var(--dash-assigned)",
  warning: "var(--dash-warning)",
  neutral: "var(--dash-retired)",
  danger: "var(--dash-lost)",
};

export function KpiStrip({
  metrics,
  canApprove,
}: {
  metrics: DashboardMetrics;
  canApprove: boolean;
}) {
  const { assets, assignments, requests, maintenance } = metrics;
  const available = assets.byStatus.AVAILABLE ?? 0;
  const assigned = assets.byStatus.ASSIGNED ?? 0;
  const repair = assets.byStatus.UNDER_REPAIR ?? 0;
  const tiles = [
    {
      label: "Total Assets",
      icon: Archive,
      value: assets.totalCount,
      meta: `${number.format(assets.activeWarrantyCount)} under active warranty`,
      fill: 100,
      color: tones.primary,
      to: "/inventory",
    },
    {
      label: "Available Assets",
      icon: CheckCircle2,
      value: available,
      meta: `${displayPercent(percent(available, assets.totalCount))} of fleet`,
      detail: "Unassigned and ready to deploy",
      fill: percent(available, assets.totalCount),
      color: tones.positive,
      to: "/inventory?status=AVAILABLE",
    },
    {
      label: "Assigned Assets",
      icon: IdCard,
      value: assigned,
      meta: `${displayPercent(percent(assigned, assets.totalCount))} utilization`,
      detail: `${number.format(assignments.active)} active · ${number.format(assignments.unconfirmed)} awaiting receipt`,
      fill: percent(assigned, assets.totalCount),
      color: tones.info,
      to: "/assignments",
    },
    {
      label: "Under Repair",
      icon: Wrench,
      value: repair,
      meta: `${number.format(maintenance.pending + maintenance.inProgress)} open tasks`,
      detail: `${maintenance.inProgress} in progress · ${maintenance.pending} pending`,
      fill: percent(repair, assets.totalCount),
      color: tones.warning,
      to: "/maintenance",
    },
    {
      label: "Pending Requests",
      icon: ClipboardClock,
      value: requests.pending,
      meta: "Awaiting approval",
      detail: `${requests.approved} approved awaiting fulfillment`,
      fill: percent(requests.pending, requests.total),
      color: tones.warning,
      to: canApprove ? approvalsQueuePath : "/requests",
    },
    {
      label: "Overdue Assignments",
      icon: Clock3,
      value: assignments.overdue,
      meta: assignments.overdue ? "Action required" : "On schedule",
      detail: `${assignments.active} active · returned excluded`,
      fill: percent(assignments.overdue, assignments.active),
      color: assignments.overdue ? tones.danger : tones.positive,
      to: "/assignments",
    },
  ];
  return (
    <WorkflowMetrics
      label="Lifecycle Overview KPIs"
      cards={tiles.map(
        ({ label, icon, value, meta, detail, fill, color, to }) => ({
          label,
          icon,
          value: number.format(value),
          to,
          description: (
            <span
              style={{ color: label === "Total Assets" ? undefined : color }}
            >
              {meta}
            </span>
          ),
          footer: (
            <span className="grid gap-1.5">
              <Meter value={fill} color={color} />
              {detail && <span className="text-xs leading-4 text-muted-foreground">
                {detail}
              </span>}
            </span>
          ),
        }),
      )}
    />
  );
}

function Meter({
  value,
  color,
  label,
}: {
  value: number;
  color: string;
  label?: string;
}) {
  return (
    <span
      role={label ? "progressbar" : undefined}
      aria-label={label}
      aria-valuenow={label ? Math.round(value) : undefined}
      className={cn(
        "block overflow-hidden rounded-sm bg-[var(--dash-inset)]",
        label ? "h-1.5" : "h-1",
      )}
    >
      <span
        className="block h-full"
        style={{ width: `${Math.min(100, value)}%`, backgroundColor: color }}
      />
    </span>
  );
}

export function PanelLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
    >
      {children}
      <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

export function WorkflowQueue({
  groups,
  canApprove,
}: {
  groups: Record<QueueTab, { total: number; items: QueueItem[] }>;
  canApprove: boolean;
}) {
  const [selected, setSelected] = useState("All");
  const entries = (
    Object.entries(groups) as [QueueTab, (typeof groups)[QueueTab]][]
  ).filter(([, group]) => group.total > 0);
  const all = {
    total: entries.reduce((sum, [, group]) => sum + group.total, 0),
    items: queuePreview(entries.map(([, group]) => group.items)),
  };
  const tabs: [string, typeof all][] =
    entries.length === 1 ? entries : [["All", all], ...entries];
  const [activeTab, activeGroup] =
    tabs.find(([name]) => name === selected) ?? tabs[0]!;
  return (
    <Tabs.Root
      value={activeTab}
      onValueChange={setSelected}
      className="dash-panel"
    >
      <header className="dash-panel-header flex-wrap py-4">
        <div className="flex items-center gap-2">
          <h2 className="dash-title">Needs Attention</h2>
          <DashStatus label={number.format(activeGroup.total)} tone="warning" />
        </div>
        <ScrollableTabs className="sm:ms-auto">
          <Tabs.List
            aria-label="Queue filter"
            className="scrollable-tab-bar items-center gap-2"
          >
            {tabs.map(([name]) => (
              <Tabs.Trigger key={name} value={name} asChild>
                <Button variant="filter">{name}</Button>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </ScrollableTabs>
      </header>
      {tabs.map(([name, group]) => (
        <Tabs.Content key={name} value={name}>
          <div className="divide-y">
            {group.items.length ? (
              group.items.map((item) => <QueueRow key={item.id} item={item} />)
            ) : (
              <p className="px-5 py-8 text-center text-xs text-muted-foreground">
                No pending workflow items for your active role scope.
              </p>
            )}
          </div>
          <footer className="dash-panel-footer">
            <span className="dash-mono">
              Showing {group.items.length} of {number.format(group.total)}{" "}
              actionable items
            </span>
            <PanelLink
              to={
                name === "Maintenance"
                  ? "/maintenance"
                  : canApprove && name !== "Ops & Returns"
                    ? approvalsQueuePath
                    : "/requests"
              }
            >
              {name === "Maintenance"
                ? "Open Maintenance"
                : canApprove && name !== "Ops & Returns"
                  ? "Open Approvals Queue"
                  : "Open Requests"}
            </PanelLink>
          </footer>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

function QueueRow({ item }: { item: QueueItem }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-3 hover:bg-[var(--dash-raised)] sm:px-5">
      <div className="min-w-0 flex-[1_1_11rem] wrap-anywhere">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-mono text-[11px] text-primary">
            {item.code}
          </span>
          <span className="text-[13px] font-semibold">{item.title}</span>
          <DashStatus label={item.status} tone={item.tone} />
        </div>
        <div className="mt-0.5 text-xs text-muted-foreground">
          {item.subject && <>{item.subject.prefix}<UserProfileLink person={item.subject.person}
            label={item.subject.person ? undefined : "Unassigned"} /> · </>}{item.meta}
        </div>
      </div>
      <Button
        asChild
        variant="outline"
        size="sm"
        className="h-7 shrink-0 text-[11px] pointer-coarse:h-11"
      >
        <Link to={item.to}>{item.action}</Link>
      </Button>
    </div>
  );
}

export function MaintenancePanel({
  stats,
  tasks,
  inspect,
}: {
  stats: DashboardMetrics["maintenance"];
  tasks: Task[];
  inspect: (id: number, tag: string) => void;
}) {
  return (
    <section className="dash-panel">
      <header className="dash-panel-header">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="dash-title">Maintenance Summary</h2>
          <span className="dash-mono">{number.format(stats.total)} tasks</span>
        </div>
        <PanelLink to="/maintenance">All tasks</PanelLink>
      </header>
      <div className="grid gap-4 p-5">
        <WorkflowMetrics
          label="Maintenance task totals"
          cards={[
            {
              label: "Pending",
              value: number.format(stats.pending),
              color: tones.warning,
            },
            {
              label: "In Progress",
              value: number.format(stats.inProgress),
              color: tones.primary,
            },
            {
              label: "Completed",
              value: number.format(stats.completed),
              color: tones.positive,
            },
          ]}
        />
        <ul className="divide-y overflow-hidden rounded-sm border bg-[var(--dash-inset)]">
          {tasks.length ? (
            tasks.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-2.5 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <AssetTag
                      tag={task.asset.assetTag}
                      onClick={() =>
                        inspect(task.asset.id, task.asset.assetTag)
                      }
                    />
                    <span
                      className="min-w-0 truncate text-xs"
                      title={task.description}
                    >
                      {task.description || formatStatus(task.maintenanceType)}
                    </span>
                  </div>
                  <p className="dash-mono mt-0.5">
                    Tech: <UserProfileLink person={task.technician} label={task.technician ? undefined : "Unassigned"} /> · Created{" "}
                    {shortDate(task.createdAt)}
                  </p>
                </div>
                <DashStatus
                  uppercase
                  label={
                    task.status === "IN_PROGRESS" ? "In Progress" : "Pending"
                  }
                  tone={task.status === "IN_PROGRESS" ? "info" : "warning"}
                />
              </li>
            ))
          ) : (
            <li className="px-3.5 py-4 text-center text-xs text-muted-foreground">
              No open maintenance tasks.
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}

const statusLegend = [
  ["AVAILABLE", "Available", tones.positive],
  ["ASSIGNED", "Assigned", tones.info],
  ["UNDER_REPAIR", "Under Repair", tones.warning],
  ["RETIRED", "Retired", tones.neutral],
  ["LOST", "Lost", tones.danger],
] as const;

export function InventoryStatus({
  assets,
}: {
  assets: DashboardMetrics["assets"];
}) {
  const { totalCount, activeWarrantyCount, byStatus } = assets;
  const inService = percent(
    (byStatus.AVAILABLE ?? 0) + (byStatus.ASSIGNED ?? 0),
    totalCount,
  );
  const coverage = percent(activeWarrantyCount, totalCount);
  const inServiceRate = displayPercent(inService);
  const segments = statusLegend.map(([key, label, color]) => ({
    label,
    color,
    count: byStatus[key] ?? 0,
    to: `/inventory?status=${key}`,
  }));
  return (
    <section className="dash-panel">
      <header className="dash-panel-header">
        <h2 className="dash-title">Inventory Status</h2>
        <span className="dash-mono">{number.format(totalCount)} total</span>
      </header>
      <div className="grid gap-3 p-4">
        <StatusDonut
          entries={segments}
          total={totalCount}
          unit="assets"
          center={{ label: "In service", value: inServiceRate, description: `${inServiceRate} of assets in service` }} 
          showPercentages
          stackWhenNarrow
        />
        <div className="grid gap-1.5 border-t pt-3">
          <div className="flex flex-wrap justify-between gap-x-2 gap-y-1 text-[11px] font-semibold text-muted-foreground">
            <span>Active Warranty Coverage</span>
            <span className="font-mono text-primary">
              {displayPercent(coverage)} ({activeWarrantyCount}/{totalCount})
            </span>
          </div>
          <Meter
            value={coverage}
            color="var(--dash-brand)"
            label="Active warranty coverage"
          />
        </div>
      </div>
    </section>
  );
}

function AssetTag({ tag, onClick }: { tag: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="max-w-full text-left font-mono text-[11px] font-medium wrap-anywhere text-primary hover:underline"
      onClick={onClick}
    >
      {tag}
    </button>
  );
}

const activityTones: Record<string, string> = {
  ASSIGNED: tones.info,
  RETURNED: tones.positive,
  REPAIRED: tones.positive,
  TRANSFERRED: tones.primary,
  STATUS_CHANGED: tones.warning,
  RETIRED: tones.neutral,
  CREATED: tones.positive,
  DAMAGED: tones.danger,
  REPORTED_LOST: tones.danger,
};

export function ActivityPanel({
  events,
  inspect,
}: {
  events: Activity[];
  inspect: (id: number, tag: string) => void;
}) {
  return (
    <section className="dash-panel flex min-h-44 flex-1 flex-col">
      <header className="dash-panel-header">
        <h2 className="dash-title">Recent Asset Activity</h2>
        <span className="dash-mono">asset_history</span>
      </header>
      <ol className="flex-1 p-5">
        {events.length ? (
          events.map((event) => (
            <li
              key={event.id}
              className="relative grid gap-1.5 pb-5 pl-6 last:pb-0"
            >
              <span
                className="absolute top-2 bottom-0 left-[3.5px] w-px bg-border"
                aria-hidden="true"
                hidden={event.id === events.at(-1)?.id}
              />
              <span
                className="absolute top-1.5 left-0 size-2 rounded-full"
                style={{
                  backgroundColor:
                    activityTones[event.eventType] ?? tones.neutral,
                }}
                aria-hidden="true"
              />
              <div className="flex flex-wrap justify-between gap-x-2 text-xs">
                <div className="min-w-0 wrap-anywhere">
                  <strong className="font-semibold"><UserProfileLink userId={event.actorId} label={event.actorName} /></strong> ·{" "}
                  <AssetTag
                    tag={event.assetTag ?? String(event.assetId)}
                    onClick={() =>
                      inspect(
                        event.assetId,
                        event.assetTag ?? String(event.assetId),
                      )
                    }
                  />
                </div>
                <time
                  className="dash-mono"
                  dateTime={event.createdAt}
                >{`${event.createdAt.slice(0, 10)} ${event.createdAt.slice(11, 16)} UTC`}</time>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="shrink-0 rounded-sm border bg-[var(--dash-raised)] px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  {event.eventType}
                </span>
                {event.description && (
                  <span
                    className="min-w-0 flex-[1_1_10rem] text-xs wrap-anywhere text-muted-foreground"
                    title={event.description}
                  >
                    {event.description}
                  </span>
                )}
              </div>
            </li>
          ))
        ) : (
          <li className="text-xs text-muted-foreground">
            No recent asset events for your scope.
          </li>
        )}
      </ol>
      <footer className="dash-panel-footer">
        <span className="dash-mono">Latest 5 asset events</span>
        <PanelLink to="/audit">View Audit Logs</PanelLink>
      </footer>
    </section>
  );
}
import { UserProfileLink } from "@/shared/user-profile-link";
import { formatStatus } from "@/lib/record-format";
