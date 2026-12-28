import type { Named } from "@/shared/workflow-ui";

export type RequestStatus =
  "PENDING" | "APPROVED" | "FULFILLED" | "REJECTED" | "CANCELLED";
export type ReviewDecision = "APPROVED" | "REJECTED";

export interface RequestModel {
  id: number;
  manufacturer: string;
  modelName: string;
}

export interface RequestPerson {
  id: number;
  firstName: string;
  lastName: string;
}

export interface AssetRequest {
  id: number;
  requestedBy: number;
  categoryId: number;
  modelId: number | null;
  category: { id: number; name: string };
  model: RequestModel | null;
  requester: RequestPerson & {
    department?: { id: number; name: string } | null;
  };
  reason: string;
  cancellationReason: string | null;
  specifications: string | null;
  createdAt: string;
  updatedAt: string;
  status: RequestStatus;
  approvals: {
    id: number;
    decision: ReviewDecision;
    decidedAt: string;
    remarks: string | null;
    approver: RequestPerson;
  }[];
}

interface FulfillmentAssignment {
  id: number;
  assignedAt: string;
  receiptConfirmed: boolean;
  returnedAt: string | null;
  asset: { id: number; assetTag: string; serialNumber: string };
}

export interface RequestDetails {
  assignments: FulfillmentAssignment[];
  pendingApprover: RequestPerson | null;
}

export type DetailsSelection = {
  row: AssetRequest | undefined;
  close: () => void;
  returnFocus: () => void;
};

export interface RequestDepartment extends Named {
  managerId: number | null;
}

export interface CreateRequestInput {
  categoryId: number;
  modelId?: number;
  specifications?: string;
  reason: string;
}
