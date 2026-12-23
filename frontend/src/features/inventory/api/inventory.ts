import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AssetSummary } from "@/services/assets";

interface InventoryFilters {
  search: string;
  status: string;
  condition: string;
  categoryId: string;
  departmentId: string;
  warranty: string;
  sort: string;
}

export function inventoryQuery(
  filters: InventoryFilters,
  page: number,
  pageSize: number,
) {
  return queryOptions({
    queryKey: ["assets", "inventory", filters, page, pageSize],
    queryFn: ({ signal }) =>
      api<AssetSummary[]>("/assets", {
        signal,
        params: { ...filters, page, limit: pageSize },
      }),
  });
}

export const inventoryFacetsQuery = queryOptions({
  queryKey: ["assets", "inventory-facets"],
  queryFn: async ({ signal }) => {
    const list = async (key: string) =>
      (
        await api<{ id: number; name: string }[]>(`/${key}`, { signal })
      ).data.map(({ id, name }) => ({ value: String(id), label: name }));
    const [categories, departments] = await Promise.all([
      list("categories"),
      list("departments"),
    ]);
    return { categories, departments };
  },
});
