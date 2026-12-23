import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AssetRef, Named } from "@/shared/workflow-ui";
import type { Stage } from "../return-status";
import { Person } from "@/lib/record-format";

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

export function returnDetailQuery(id: number | null) {
  return queryOptions({
    queryKey: ["returns", "detail", id],
    enabled: id !== null,
    queryFn: ({ signal }) =>
      api<ReturnDetail>(`/returns/${id}`, { signal }).then(
        (result) => result.data,
      ),
  });
}
