import { ArrowRight } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { formatStatus } from "@/lib/record-format";
import { ReturnStatus } from "@/features/returns/lib/return-status";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import type { useAssetAssignmentHistory, useAssetLifecycleRecords } from "@/hooks/use-inventory";
import { currency, currentTone } from "../../../lib/inventory-format";
import { lifecycleDate, LifecycleRecordList } from "./lifecycle-record-list";

const statusTones: Partial<Record<string, BadgeTone>> = {
  PENDING: "warning",
  IN_PROGRESS: "info",
  COMPLETED: "positive",
  UNDER_REVIEW: "info",
  RESOLVED: "positive",
  REJECTED: "danger",
};

function LifecycleStatus({ status }: { status: string }) {
  return <Badge variant={statusTones[status] ?? "neutral"}>{formatStatus(status)}</Badge>;
}

export function ReturnRecords({
  records,
}: {
  records: ReturnType<typeof useAssetLifecycleRecords>["returns"];
}) {
  return (
    <LifecycleRecordList
      title="Returns"
      query={records}
      empty="No return or inspection records for this asset."
      describe={(row) => ({
        reference: `RET-${row.id}`,
        title: <UserProfileLink person={row.custodian} />,
        status: <ReturnStatus status={row.status} />,
        facts: [
          { label: "Initiated on", value: lifecycleDate(row.createdAt) },
          {
            label: "Expected return",
            value: lifecycleDate(row.expectedReturnDate),
          },
          { label: "Received on", value: lifecycleDate(row.receivedAt) },
          {
            label: "Inspected by",
            value: row.inspectedBy && (
              <UserProfileLink person={row.inspectedBy} />
            ),
          },
          {
            label: "Inspected condition",
            value: row.inspectedCondition && (
              <DashStatus
                label={formatStatus(row.inspectedCondition)}
                tone={currentTone(row.inspectedCondition)}
              />
            ),
          },
        ],
        notes: [
          { label: "Return reason", value: row.reason },
          { label: "Inspection notes", value: row.inspectionNotes },
        ],
      })}
    />
  );
}

export function DamageRecords({
  records,
}: {
  records: ReturnType<typeof useAssetLifecycleRecords>["reports"];
}) {
  return (
    <LifecycleRecordList
      title="Damage & Loss"
      query={records}
      empty="No damage or loss reports for this asset."
      describe={(row) => ({
        reference: `DHR-${row.id}`,
        title: `${formatStatus(row.reportType)} report`,
        status: <LifecycleStatus status={row.status} />,
        facts: [
          { label: "Incident date", value: lifecycleDate(row.incidentDate) },
          {
            label: "Reported by",
            value: row.reportedBy && (
              <UserProfileLink person={row.reportedBy} />
            ),
          },
        ],
        notes: [
          { label: "Description", value: row.description },
          { label: "Resolution", value: row.resolution },
        ],
      })}
    />
  );
}

export function MaintenanceRecords({
  records,
}: {
  records: ReturnType<typeof useAssetLifecycleRecords>["tasks"];
}) {
  return (
    <LifecycleRecordList
      title="Maintenance"
      query={records}
      empty="No maintenance tasks for this asset."
      describe={(row) => ({
        reference: `MNT-${row.id}`,
        title: `${formatStatus(row.maintenanceType)} maintenance`,
        status: <LifecycleStatus status={row.status} />,
        facts: [
          {
            label: "Technician",
            value: row.technician ? (
              <UserProfileLink person={row.technician} />
            ) : (
              "Unassigned"
            ),
          },
          {
            label: "Cost",
            value: row.cost == null ? null : currency.format(Number(row.cost)),
          },
          { label: "Started on", value: lifecycleDate(row.startedAt) },
          { label: "Completed on", value: lifecycleDate(row.completedAt) },
        ],
        notes: [
          { label: "Task description", value: row.description },
          { label: "Completion notes", value: row.completionNotes },
        ],
      })}
    />
  );
}

export function TransferRecords({
  records,
}: {
  records: ReturnType<typeof useAssetLifecycleRecords>["transfers"];
}) {
  return (
    <LifecycleRecordList
      title="Transfers"
      query={records}
      empty="No inventory transfers for this asset."
      describe={(row) => ({
        reference: `TRF-${row.id}`,
        title: (
          <>
            {row.fromDepartment.name}{" "}
            <ArrowRight
              aria-hidden="true"
              className="inline size-3.5 align-text-bottom text-muted-foreground"
            />
            <span className="sr-only"> to </span> {row.toDepartment.name}
          </>
        ),
        status: <LifecycleStatus status={row.status} />,
        facts: [
          { label: "Initiated on", value: lifecycleDate(row.createdAt) },
          {
            label: "Initiated by",
            value: row.initiatedBy && (
              <UserProfileLink person={row.initiatedBy} />
            ),
          },
          { label: "Received on", value: lifecycleDate(row.receivedAt) },
          {
            label: "Received by",
            value: row.receivedBy && (
              <UserProfileLink person={row.receivedBy} />
            ),
          },
        ],
        notes: [{ label: "Transfer reason", value: row.transferReason }],
      })}
    />
  );
}

export function AssignmentHistory({
  history,
}: {
  history: ReturnType<typeof useAssetAssignmentHistory>;
}) {
  return (
    <LifecycleRecordList
      title="Assignment History"
      query={history}
      empty="No assignments have been recorded."
      describe={(row) => ({
        reference: `Assignment #${row.id}`,
        title: <UserProfileLink person={row.assignedTo} />,
        status: (
          <DashStatus
            label={
              row.lossReportId
                ? "Closed"
                : row.returnedAt
                  ? "Returned"
                  : "Active custody"
            }
            tone={row.returnedAt || row.lossReportId ? "neutral" : "info"}
          />
        ),
        facts: [
          { label: "Assigned on", value: lifecycleDate(row.assignedAt) },
          {
            label: "Assigned by",
            value: <UserProfileLink person={row.assignedBy} />,
          },
          {
            label: "Expected return",
            value: lifecycleDate(row.expectedReturnDate),
          },
          {
            label: row.lossReportId ? "Closed on" : "Returned on",
            value: lifecycleDate(row.returnedAt),
          },
          {
            label:
              row.receiptConfirmed && row.receiptConfirmedAt
                ? "Receipt confirmed on"
                : "Receipt",
            value: row.receiptConfirmed
              ? (lifecycleDate(row.receiptConfirmedAt) ?? "Confirmed")
              : row.returnedAt || row.lossReportId
                ? "Unconfirmed"
                : "Awaiting confirmation",
          },
        ],
        notes: [{ label: "Assignment reason", value: row.assignmentReason }],
      })}
    />
  );
}
