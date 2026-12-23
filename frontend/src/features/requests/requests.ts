export type RequestStatus =
  "PENDING" | "APPROVED" | "FULFILLED" | "REJECTED" | "CANCELLED";
export type ReviewDecision = "APPROVED" | "REJECTED";

export const approvalsQueuePath = "/requests?tab=approvals";

export const requestColumnPriorities = {
  Category: "medium",
  "Submitted Date": "medium",
  "Requested Model": "wide",
  Reason: "wide",
  Department: "wide",
} as const;

interface RequestModel {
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

export const requestCode = (id: number) => `REQ-${id}`;
export const requestedModelName = (model: RequestModel) =>
  `${model.manufacturer} ${model.modelName}`;
