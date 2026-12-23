import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  ChevronRight,
  ClipboardList,
  ContactRound,
  History,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import { assetActivityQuery } from "@/features/audit/api/audit";
import type { AssignmentSummary } from "@/services/assets";
import { RecordDetails } from "@/shared/record-details";
import { useRecords } from "@/shared/workflow-ui";
import { ActivityHistory } from "./activity-history";
import { AssignmentHistory } from "./assignment-history";
import {
  DamageRecords,
  MaintenanceRecords,
  ReturnRecords,
  TransferRecords,
} from "./operational-records";
import type {
  DamageRecord,
  RepairRecord,
  ReturnRecord,
  TransferRecord,
} from "../types/operational-records";

export function AssetLifecycle({
  assetId,
  assetTag,
  returns,
  reports,
  tasks,
  transfers,
}: {
  assetId: string;
  assetTag: string;
  returns: ReturnType<typeof useRecords<ReturnRecord>>;
  reports: ReturnType<typeof useRecords<DamageRecord>>;
  tasks: ReturnType<typeof useRecords<RepairRecord>>;
  transfers: ReturnType<typeof useRecords<TransferRecord>>;
}) {
  const titleId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const assignments = useRecords<AssignmentSummary>("/assignments", true, {
    assetId,
  });
  const activity = useQuery(assetActivityQuery(assetId, 1));

  const groups = [
    {
      label: "Assignment History",
      icon: ContactRound,
      count: assignments.data?.length,
      content: <AssignmentHistory history={assignments} />,
    },
    {
      label: "Returns",
      icon: ClipboardList,
      count: returns.data?.length,
      content: <ReturnRecords records={returns} />,
    },
    {
      label: "Damage & Loss",
      icon: TriangleAlert,
      count: reports.data?.length,
      content: <DamageRecords records={reports} />,
    },
    {
      label: "Maintenance",
      icon: Wrench,
      count: tasks.data?.length,
      content: <MaintenanceRecords records={tasks} />,
    },
    {
      label: "Transfers",
      icon: ArrowLeftRight,
      count: transfers.data?.length,
      content: <TransferRecords records={transfers} />,
    },
    {
      label: "Activity Log",
      icon: History,
      count: activity.data?.meta?.total,
      content: <ActivityHistory assetId={assetId} />,
    },
  ];
  const group = groups.find(({ label }) => label === selected);

  return (
    <section aria-labelledby={titleId} className="dash-panel overflow-hidden">
      <header className="dash-panel-header">
        <h2
          id={titleId}
          className="font-heading text-lg leading-6 font-semibold"
        >
          Lifecycle &amp; Audit
        </h2>
      </header>
      <div className="grid gap-px bg-border @min-[29rem]/asset-record:grid-cols-2 @min-[45rem]/asset-record:grid-cols-3">
        {groups.map(({ label, icon: Icon, count }) => (
          <button
            key={label}
            type="button"
            aria-haspopup="dialog"
            className="flex min-h-12 min-w-0 cursor-pointer items-center gap-3 bg-card px-5 py-2.5 text-left text-[13px] font-medium hover:bg-[var(--dash-raised)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setSelected(label);
            }}
          >
            <Icon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span className="min-w-0 flex-1">{label}</span>
            <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
              {count === undefined ? (
                <span aria-hidden="true">—</span>
              ) : (
                <>
                  {count.toLocaleString()}
                  <span className="sr-only"> records</span>
                </>
              )}
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          </button>
        ))}
      </div>
      <RecordDetails
        title={group?.label}
        description={assetTag}
        close={() => setSelected(null)}
        restoreFocus={() => trigger.current?.focus()}
      >
        {group?.content}
      </RecordDetails>
    </section>
  );
}
