import type { AssignmentReceiptSignature } from "@/features/assignments/api/assignments";
import type { Named } from "@/shared/workflow-ui";
import type { Person } from "@/lib/record-format";

export interface AssignmentDates {
  id: number;
  assignedAt: string;
  expectedReturnDate: string | null;
  returnedAt: string | null;
  lossReportId: number | null;
  receiptConfirmed: boolean;
  receiptConfirmedAt: string | null;
  assignedTo: Person;
  assignedBy: Person;
}

export interface AssignedAssetRow extends AssignmentDates {
  assetId: number;
  assetTag: string;
  modelName: string;
  model: string;
  manufacturer: string;
  categoryName: string;
  assetStatus: string;
  assetCondition: string;
  hasPendingReturn: boolean;
  hasReceiptToSign?: boolean;
  hasOpenDamageReport?: boolean;
}

interface AssignmentReturn {
  id: number;
  status: "INITIATED" | "RECEIVED" | "INSPECTED" | "COMPLETED" | "CANCELLED";
  createdAt: string;
  receivedAt: string | null;
  inspectedAt: string | null;
}

export interface CustodyIncident {
  id: number;
  reportType: "DAMAGE" | "LOSS";
  status: string;
  description: string;
  incidentDate: string;
  updatedAt: string;
  reportedBy: Pick<Person, "firstName" | "lastName">;
  reviewedBy: Pick<Person, "firstName" | "lastName"> | null;
  reviewNote: string | null;
  maintenanceTasks: {
    id: number;
    status: string;
    maintenanceType: string;
    description: string;
    completionNotes: string | null;
    technician: Pick<Person, "firstName" | "lastName"> | null;
    createdAt: string;
    startedAt: string | null;
    completedAt: string | null;
  }[];
}

export interface AssignedAssetDetail extends AssignmentDates {
  assetId: number;
  hasOpenDamageReport: boolean;
  custodyIncident: CustodyIncident | null;
  signature: AssignmentReceiptSignature | null;
  asset: {
    status: string;
    condition: string;
    serialNumber: string;
    warrantyExpiry: string | null;
    model: { description: string | null };
    maintenanceTasks: { id: number; status: "PENDING" | "IN_PROGRESS" }[];
  };
  returns: AssignmentReturn[];
}
