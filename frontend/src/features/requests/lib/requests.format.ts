import type { RequestModel } from "./requests.types";

export const approvalsQueuePath = "/requests?tab=approvals";

export const requestColumnPriorities = {
  Category: "medium",
  "Submitted Date": "medium",
  "Requested Model": "wide",
  Reason: "wide",
  Department: "wide",
} as const;

export const requestCode = (id: number) => `REQ-${id}`;
export const requestedModelName = (model: RequestModel) =>
  `${model.manufacturer} ${model.modelName}`;
