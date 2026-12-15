import type { Named } from "@/shared/workflow-ui";
import type { Person } from "@/lib/record-format";

export interface ReturnRecord {
  id: number;
  assignmentId: number;
  status: string;
  custodian: Person;
  inspectedBy: Person | null;
  inspectionNotes: string | null;
  inspectedCondition: string | null;
}
export interface DamageRecord {
  id: number;
  reportType: string;
  incidentDate: string;
  status: string;
  description: string;
  resolution: string | null;
}
export interface RepairRecord {
  id: number;
  maintenanceType: string;
  technician: Person | null;
  completionNotes: string | null;
  cost: string;
  status: string;
}
export interface TransferRecord {
  id: number;
  status: string;
  fromDepartment: Named;
  fromLocation: Named;
  toDepartment: Named;
  toLocation: Named;
  receivedAt: string | null;
  receivedBy: Person | null;
}
