import type { AssetRef } from "@/shared/workflow-ui";
import type { Person } from "@/lib/record-format";

export const maintenanceTypeOptions = [
  { value: "CORRECTIVE", label: "Corrective" },
  { value: "PREVENTIVE", label: "Preventive" },
];

export interface Task {
  id: number;
  assetId: number;
  asset: AssetRef;
  status: string;
  maintenanceType: string;
  canExecute: boolean;
  technician: Person | null;
  assignedBy: Person;
  cost: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  description: string;
  completionNotes: string | null;
  damageReport: Pick<Report, "id" | "description"> | null;
}
export interface Report {
  id: number;
  assetId: number;
  asset: AssetRef & { maintenanceTasks?: { id: number }[] };
  reportType: string;
  incidentDate: string;
  reportedBy: Person;
  maintenanceType: "CORRECTIVE" | "PREVENTIVE" | null;
  status: string;
  createdAt: string;
  description: string;
  resolution: string | null;
  maintenanceTasks?: { id: number; status: string }[];
}
export interface Staff extends Person {
  roles: string[];
  isActive: boolean;
}

export const isOpenTask = ({ status }: { status: string }) =>
  status === "PENDING" || status === "IN_PROGRESS";
export const isOpenReport = ({ status }: Report) =>
  status === "PENDING" || status === "UNDER_REVIEW";

export interface CreateTaskInput {
  assetId: number;
  maintenanceType: string;
  technicianId?: number;
  damageReportId?: number;
  cost?: number;
  description: string;
}

export type UpdateTaskInput =
  | { technicianId: number | null }
  | { status: "IN_PROGRESS" | "CANCELLED" }
  | { status: "COMPLETED"; cost?: number; completionNotes: string; resultingCondition: string };

export interface CreateIncidentInput {
  assetId: number;
  reportType: string;
  maintenanceType?: string;
  incidentDate: string;
  description: string;
}

export interface ReviewIncidentInput {
  status: string;
  resolution: string;
  verifiedCondition?: string;
}
