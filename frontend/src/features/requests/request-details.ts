import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AssetRequest, RequestPerson } from "./requests";

interface FulfillmentAssignment {
  id: number;
  assignedAt: string;
  receiptConfirmed: boolean;
  returnedAt: string | null;
  asset: { id: number; assetTag: string; serialNumber: string };
}

interface RequestDetails {
  assignments: FulfillmentAssignment[];
  pendingApprover: RequestPerson | null;
}

export function useRequestDetails(
  requestId: number | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["requests", "detail", requestId],
    queryFn: ({ signal }) =>
      api<RequestDetails>(`/requests/${requestId}`, { signal }),
    enabled: requestId !== undefined && enabled,
  });
}

export type DetailsSelection = {
  row: AssetRequest | undefined;
  close: () => void;
  returnFocus: () => void;
};
