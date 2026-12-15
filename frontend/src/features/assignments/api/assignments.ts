import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AssignmentReceiptSignature } from "@/features/assignments/components/receipt-delivery";
import type { AssetRef, Named } from "@/shared/workflow-ui";
import { Person } from "@/lib/record-format";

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

export type AssignmentRow = CustodyRecord & { assetTag: string; modelName: string };
type AssignmentDetail = CustodyRecord & { asset: AssetRef; signature: AssignmentReceiptSignature | null };

export function assignmentDetailQuery(id: number | null) {
  return queryOptions({
    queryKey: ["assignments", "detail", id], enabled: id !== null,
    queryFn: ({ signal }) => api<AssignmentDetail>(`/assignments/${id}`, { signal }).then((response) => response.data),
  });
}
