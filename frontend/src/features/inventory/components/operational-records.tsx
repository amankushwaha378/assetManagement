import { formatStatus, stamp } from "@/lib/record-format";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import { WorkflowStatus, type useRecords } from "@/shared/workflow-ui";
import type { DamageRecord, RepairRecord, ReturnRecord, TransferRecord } from "../types/operational-records";
import { currency, currentTone } from "./asset-detail-panels";
import { LifecycleRecordList } from "./lifecycle-record-list";

export function ReturnRecords({ records }: { records: ReturnType<typeof useRecords<ReturnRecord>> }) {
  return (
    <LifecycleRecordList title="Returns" query={records} empty="No return or inspection records for this asset."
      describe={(row) => ({
        title: `RET-${row.id}`,
        fields: [
          { label: "Assigned To", value: <UserProfileLink person={row.custodian} /> },
          { label: "Inspected By", value: <UserProfileLink person={row.inspectedBy} /> },
          { label: "Status", value: <WorkflowStatus status={row.status} /> },
          { label: "Condition", value: row.inspectedCondition && (
            <DashStatus label={row.inspectedCondition} tone={currentTone(row.inspectedCondition)} />
          ) },
          { label: "Inspection Notes", value: row.inspectionNotes, fullWidth: true },
        ],
      })}
    />
  );
}

export function DamageRecords({ records }: { records: ReturnType<typeof useRecords<DamageRecord>> }) {
  return (
    <LifecycleRecordList title="Damage & Loss" query={records} empty="No damage or loss reports for this asset."
      describe={(row) => ({
        title: `DHR-${row.id}`,
        fields: [
          { label: "Incident Type", value: <WorkflowStatus status={row.reportType} /> },
          { label: "Incident Date", value: row.incidentDate },
          { label: "Status", value: <WorkflowStatus status={row.status} /> },
          { label: "Description", value: row.description, fullWidth: true },
          { label: "Resolution", value: row.resolution, fullWidth: true },
        ],
      })}
    />
  );
}

export function MaintenanceRecords({ records }: { records: ReturnType<typeof useRecords<RepairRecord>> }) {
  return (
    <LifecycleRecordList title="Maintenance" query={records} empty="No maintenance tasks for this asset."
      describe={(row) => ({
        title: `MNT-${row.id}`,
        fields: [
          { label: "Maintenance Type", value: formatStatus(row.maintenanceType) },
          { label: "Technician", value: <UserProfileLink person={row.technician} /> },
          { label: "Cost", value: currency.format(Number(row.cost)) },
          { label: "Status", value: <WorkflowStatus status={row.status} /> },
          { label: "Completion Notes", value: row.completionNotes, fullWidth: true },
        ],
      })}
    />
  );
}

export function TransferRecords({ records }: { records: ReturnType<typeof useRecords<TransferRecord>> }) {
  return (
    <LifecycleRecordList title="Transfers" query={records} empty="No inventory transfers for this asset."
      describe={(row) => ({
        title: `TRF-${row.id}`,
        fields: [
          { label: "Source", value: row.fromDepartment.name },
          { label: "Destination", value: row.toDepartment.name },
          { label: "Status", value: <WorkflowStatus status={row.status} /> },
          { label: "Received By", value: row.receivedAt && <UserProfileLink person={row.receivedBy} /> },
          { label: "Received At", value: row.receivedAt && stamp(row.receivedAt) },
        ],
      })}
    />
  );
}
