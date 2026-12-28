import type { AssetRef, Named } from "@/shared/workflow-ui";
import type { Person } from "@/lib/record-format";

export interface Transfer {
  id: number;
  assetId: number;
  asset: AssetRef;
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  fromDepartment: Named;
  toDepartment: Named;
  initiatedBy: Person;
  receivedBy: Person | null;
  transferReason: string;
  createdAt: string;
  receivedAt: string | null;
}

export type TransferAction = "cancel" | "complete";
