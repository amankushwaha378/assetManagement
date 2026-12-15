import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AssetRequest } from "./requests";

interface FulfillmentAssignment {
  id: number;
  assignedAt: string;
  receiptConfirmed: boolean;
  returnedAt: string | null;
  asset: { id: number; assetTag: string; serialNumber: string; location: { name: string } };
}

export function useFulfillment(row?: AssetRequest) {
  const requestId = row?.id;
  return useQuery({
    queryKey: ["requests", "detail", requestId],
    queryFn: ({ signal }) => api<{ assignments: FulfillmentAssignment[] }>(`/requests/${requestId}`, { signal }),
    enabled: row?.status === "FULFILLED",
  });
}

export type DetailsSelection = { row: AssetRequest | undefined; close: () => void; returnFocus: () => void };
