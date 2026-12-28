import { skipToken, useQuery } from "@tanstack/react-query";
import { getMyAssets, getMyAssetDetails } from "../services/my-assets.service";

export function useMyAssets(userId: number) {
  return useQuery({
    queryKey: ["assignments", "workspace", { assignedTo: String(userId) }],
    queryFn: ({ signal }) => getMyAssets(userId, signal),
  });
}

export function useMyAssetDetails(id: number | undefined) {
  return useQuery({
    queryKey: ["assignments", "detail", id],
    queryFn: id === undefined ? skipToken : ({ signal }) => getMyAssetDetails(id, signal),
    staleTime: 0,
    refetchInterval: ({ state }) => state.data?.custodyIncident ? 15_000 : false,
  });
}
