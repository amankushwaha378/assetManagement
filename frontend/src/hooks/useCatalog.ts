import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { Catalog } from "@/features/administration/lib/administration.types";
import {
  createCatalogEntry, deleteCatalogEntry, getCategories, getDepartments, getModels, updateCatalogEntry,
} from "@/services/catalog.service";

const catalogLoaders = {
  departments: getDepartments,
  categories: getCategories,
  models: getModels,
};

export function useCatalog(kind: Catalog) {
  return useQuery({
    queryKey: [kind, "workspace", undefined],
    queryFn: ({ signal }) => catalogLoaders[kind](signal),
  });
}

export function useCatalogCategories(enabled: boolean) {
  return useQuery({
    queryKey: ["categories", "workspace", undefined],
    queryFn: ({ signal }) => getCategories(signal),
    enabled,
  });
}

function refreshCatalog(client: QueryClient) {
  return client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== "session" });
}

export function useCreateCatalogEntry(kind: Catalog) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => createCatalogEntry(kind, body),
    onSuccess: () => refreshCatalog(client),
  });
}

export function useUpdateCatalogEntry(kind: Catalog) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: Record<string, unknown> }) => updateCatalogEntry(kind, id, body),
    onSuccess: () => refreshCatalog(client),
  });
}

export function useDeleteCatalogEntry(kind: Catalog) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteCatalogEntry(kind, id),
    onSuccess: () => refreshCatalog(client),
  });
}
