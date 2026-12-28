import type { Person } from "@/lib/record-format";
import type { AssetRef, Named } from "@/shared/workflow-ui";

export interface AssignmentReceiptSignature {
  signedName: string | null;
  signedAt: string | null;
  policyVersion: number;
}

export interface Custodian extends Person {
  department: Named | null;
}

interface CustodyRecord {
  id: number;
  assetId: number;
  requestId: number | null;
  assignedTo: Custodian;
  assignedBy: Person;
  assignedAt: string;
  expectedReturnDate: string | null;
  returnedAt: string | null;
  lossReportId: number | null;
  receiptConfirmed: boolean;
  receiptConfirmedAt: string | null;
  assignmentReason: string | null;
}

export type AssignmentRow = CustodyRecord & {
  assetTag: string;
  modelName: string;
  assetStatus: AssetRef["status"];
  hasPendingReturn: boolean;
};
export type AssignmentDetail = CustodyRecord & {
  asset: AssetRef;
  signature: AssignmentReceiptSignature | null;
};

export interface AssignmentEmployee extends Person {
  departmentName: string | null;
}

export interface ApprovedRequest {
  id: number;
  requester: Person;
  category: Named;
  model: { id: number; manufacturer: string; modelName: string } | null;
}

export interface Receipt {
  recipientName: string;
  assetName: string;
  assetTag: string;
  categoryName: string;
  serialNumber: string;
  policyVersion: number;
  policyText: string;
  acceptanceText: string;
  revision: string;
  signedName: string | null;
  signedAt: string | null;
}

export interface CreateAssignmentInput {
  assetId: number;
  assignedTo: number;
  requestId?: number;
  assignmentReason?: string;
  expectedReturnDate?: string;
}

export interface SignReceiptInput {
  name: string;
  accepted: boolean;
  revision: string;
}

export type AssignmentStage = "active" | "receipt" | "overdue" | "returned";
