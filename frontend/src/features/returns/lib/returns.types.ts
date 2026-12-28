import type { Person } from "@/lib/record-format";
import type { AssetRef, Named } from "@/shared/workflow-ui";
import type { Stage } from "./return-status";

export interface ReturnRow {
  id: number;
  assignmentId: number;
  assetId: number;
  assetTag: string;
  modelName: string;
  custodian: Person & { department: Named | null };
  reason: string | null;
  expectedReturnDate: string | null;
  createdAt: string;
  status: Stage;
}

export interface ReturnDetail {
  id: number;
  assignmentId: number;
  assignment: {
    asset: AssetRef;
    assignedTo: Person;
    returnedAt: string | null;
  };
  initiatedBy: Person;
  receivedBy: Person | null;
  inspectedBy: Person | null;
  reason: string | null;
  expectedReturnDate: string | null;
  createdAt: string;
  receivedAt: string | null;
  inspectedAt: string | null;
  inspectedCondition: string | null;
  inspectionOutcome: string | null;
  inspectionNotes: string | null;
  status: Stage;
}

export interface ActiveAssignment {
  id: number;
  assetTag: string;
  modelName: string;
  assignedTo: Person;
}

export type ReturnConfirmationAction = "receive" | "cancel" | "complete";
