import type { Person } from "@/lib/record-format";
import type { Report, Task } from "@/features/maintenance/lib/maintenance.types";
import type { ReturnRow } from "@/features/returns/lib/returns.types";
import type { Transfer } from "@/features/transfers/lib/transfers.types";

export type ReturnRecord = Pick<
  ReturnRow,
  | "id"
  | "assignmentId"
  | "status"
  | "custodian"
  | "createdAt"
  | "expectedReturnDate"
  | "reason"
> & {
  receivedAt: string | null;
  inspectedBy: Person | null;
  inspectionNotes: string | null;
  inspectedCondition: string | null;
};
export type DamageRecord = Pick<
  Report,
  | "id"
  | "reportType"
  | "incidentDate"
  | "status"
  | "reportedBy"
  | "description"
  | "resolution"
>;
export type RepairRecord = Pick<
  Task,
  | "id"
  | "maintenanceType"
  | "technician"
  | "description"
  | "completionNotes"
  | "cost"
  | "status"
  | "startedAt"
  | "completedAt"
>;
export type TransferRecord = Pick<
  Transfer,
  | "id"
  | "status"
  | "fromDepartment"
  | "toDepartment"
  | "initiatedBy"
  | "createdAt"
  | "transferReason"
  | "receivedAt"
  | "receivedBy"
>;
