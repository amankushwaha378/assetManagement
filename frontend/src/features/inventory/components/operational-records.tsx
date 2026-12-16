import { Tabs } from "radix-ui";
import { useState } from "react";
import { TableCell } from "@/components/ui/table";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import { WorkflowStatus, WorkflowTable, type useRecords } from "@/shared/workflow-ui";
import type { DamageRecord, RepairRecord, ReturnRecord, TransferRecord } from "../types/operational-records";
import { currency, currentTone } from "./asset-detail-panels";
import { formatStatus, stamp } from "@/lib/record-format";

export function OperationalRecords({
  returns,
  reports,
  tasks,
  transfers,
}: {
  returns: ReturnType<typeof useRecords<ReturnRecord>>;
  reports: ReturnType<typeof useRecords<DamageRecord>>;
  tasks: ReturnType<typeof useRecords<RepairRecord>>;
  transfers: ReturnType<typeof useRecords<TransferRecord>>;
}) {
  const [active, setActive] = useState("returns");
  const [page, setPage] = useState(1);
  const tabs = [
    { id: "returns", label: "Returns & Inspections", list: returns },
    { id: "damage", label: "Damage & Loss", list: reports },
    { id: "maintenance", label: "Maintenance", list: tasks },
    { id: "transfers", label: "Transfers", list: transfers },
  ];
  const paginate = { page, setPage, embedded: true, compact: true };
  return (
    <Tabs.Root
      value={active}
      onValueChange={(value) => {
        setActive(value);
        setPage(1);
      }}
      className="dash-panel overflow-hidden"
    >
      <Tabs.List
        aria-label="Operational Records"
        className="scrollable-tab-bar items-center gap-x-5 border-b px-5 pt-3"
      >
        {tabs.map(({ id, label, list }) => (
          <Tabs.Trigger
            key={id}
            value={id}
            className="flex items-center gap-1.5 border-b-2 border-transparent pb-2.5 text-[13px] font-medium text-muted-foreground hover:text-foreground data-[state=active]:border-[var(--dash-brand)] data-[state=active]:text-foreground"
          >
            {label}
            <span className="dash-mono rounded-sm bg-muted px-1.5">
              {list.data?.length ?? "—"}
            </span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value="returns">
        <WorkflowTable
          responsive
          {...paginate}
          title="Returns & Inspections"
          unit="records"
          rows={returns.data ?? []}
          loading={returns.isPending}
          error={returns.error}
          retry={() => void returns.refetch()}
          empty="No return or inspection records for this asset."
          headers={[
            "Return ID",
            "Assigned To",
            "Inspected By",
            "Inspection Notes",
            "Condition",
          ]}
          render={(row) => (
            <>
              <TableCell className="font-mono text-xs text-primary">
                RET-{row.id}
              </TableCell>
              <TableCell className="text-xs"><UserProfileLink person={row.custodian} /></TableCell>
              <TableCell className="text-xs">
                <UserProfileLink person={row.inspectedBy} />
              </TableCell>
              <TableCell className="text-xs whitespace-normal">
                {row.inspectionNotes ?? "—"}
              </TableCell>
              <TableCell>
                {row.inspectedCondition ? (
                  <DashStatus
                    label={row.inspectedCondition}
                    tone={currentTone(row.inspectedCondition)}
                  />
                ) : (
                  <WorkflowStatus status={row.status} />
                )}
              </TableCell>
            </>
          )}
        />
      </Tabs.Content>
      <Tabs.Content value="damage">
        <WorkflowTable
          responsive
          {...paginate}
          title="Damage & Loss"
          unit="reports"
          rows={reports.data ?? []}
          loading={reports.isPending}
          error={reports.error}
          retry={() => void reports.refetch()}
          empty="No damage or loss reports for this asset."
          headers={[
            "Report ID",
            "Incident Type & Date",
            "Description",
            "Resolution",
            "Status",
          ]}
          render={(row) => (
            <>
              <TableCell className="font-mono text-xs text-primary">
                DHR-{row.id}
              </TableCell>
              <TableCell>
                <WorkflowStatus status={row.reportType} />
                <p className="dash-mono">{row.incidentDate}</p>
              </TableCell>
              <TableCell className="text-xs whitespace-normal">
                {row.description}
              </TableCell>
              <TableCell className="text-xs whitespace-normal">
                {row.resolution ?? "—"}
              </TableCell>
              <TableCell>
                <WorkflowStatus status={row.status} />
              </TableCell>
            </>
          )}
        />
      </Tabs.Content>
      <Tabs.Content value="maintenance">
        <WorkflowTable
          responsive
          {...paginate}
          title="Maintenance"
          unit="tasks"
          rows={tasks.data ?? []}
          loading={tasks.isPending}
          error={tasks.error}
          retry={() => void tasks.refetch()}
          empty="No maintenance tasks for this asset."
          headers={[
            "Task ID",
            "Maintenance Type",
            "Technician",
            "Completion Notes",
            "Cost",
            "Status",
          ]}
          render={(row) => (
            <>
              <TableCell className="font-mono text-xs text-primary">
                MNT-{row.id}
              </TableCell>
              <TableCell className="text-xs">
                {formatStatus(row.maintenanceType)}
              </TableCell>
              <TableCell className="text-xs">
                <UserProfileLink person={row.technician} />
              </TableCell>
              <TableCell className="text-xs whitespace-normal">
                {row.completionNotes ?? "—"}
              </TableCell>
              <TableCell className="dash-mono">
                {currency.format(Number(row.cost))}
              </TableCell>
              <TableCell>
                <WorkflowStatus status={row.status} />
              </TableCell>
            </>
          )}
        />
      </Tabs.Content>
      <Tabs.Content value="transfers">
        <WorkflowTable
          responsive
          {...paginate}
          title="Transfers"
          unit="records"
          rows={transfers.data ?? []}
          loading={transfers.isPending}
          error={transfers.error}
          retry={() => void transfers.refetch()}
          empty="No inventory transfers for this asset."
          headers={["Transfer ID", "Source", "Destination", "Receipt Details", "Status"]}
          render={(row) => (
            <>
              <TableCell className="font-mono text-xs text-primary">
                TRF-{row.id}
              </TableCell>
              <TableCell className="text-xs">
                {row.fromLocation.name}
                <p className="text-muted-foreground">
                  {row.fromDepartment.name}
                </p>
              </TableCell>
              <TableCell className="text-xs">
                {row.toLocation.name}
                <p className="text-muted-foreground">{row.toDepartment.name}</p>
              </TableCell>
              <TableCell className="text-xs">
                {row.receivedAt
                  ? <><UserProfileLink person={row.receivedBy} /> · {stamp(row.receivedAt)}</>
                  : "—"}
              </TableCell>
              <TableCell>
                <WorkflowStatus status={row.status} />
              </TableCell>
            </>
          )}
        />
      </Tabs.Content>
    </Tabs.Root>
  );
}
