import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AssetDetail } from "@/services/assets";

export function assetDetailQuery(id: string) {
  return queryOptions({
    queryKey: ["assets", "detail", id],
    queryFn: ({ signal }) =>
      api<AssetDetail>(`/assets/${encodeURIComponent(id)}`, { signal }),
  });
}
