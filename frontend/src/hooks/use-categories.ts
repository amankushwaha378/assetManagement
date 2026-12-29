import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { UpdateCategoryInput } from "@/features/admin/categories/lib/types";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "@/services/categories.service";

export const categoriesQueryKey = ["categories", "workspace", undefined] as const;

const categoryDependentKeys = [
  "categories",
  "models",
  "assets",
  "requests",
  "assignments",
  "reports",
  "dashboard",
  "users",
] as const;

function invalidateCategoryQueries(client: QueryClient) {
  return Promise.all(
    categoryDependentKeys.map((key) => client.invalidateQueries({ queryKey: [key] })),
  );
}

export function useCategories() {
  return useQuery({
    queryKey: categoriesQueryKey,
    queryFn: ({ signal }) => getCategories(signal),
  });
}

export function useCreateCategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createCategory,
    onSuccess: () => invalidateCategoryQueries(client),
  });
}

export function useUpdateCategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateCategoryInput }) =>
      updateCategory(id, body),
    onSuccess: () => invalidateCategoryQueries(client),
  });
}

export function useDeleteCategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => invalidateCategoryQueries(client),
  });
}
