import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { UpdateModelInput } from "@/features/admin/models/lib/types";
import { createModel, deleteModel, getModels, updateModel } from "@/services/models.service";

export const modelsQueryKey = ["models", "workspace", undefined] as const;

const modelDependentKeys = [
  "models", "categories", "assets", "requests", "assignments", "returns", "transfers",
  "maintenance-tasks", "damage-reports", "reports", "dashboard", "users",
] as const;

function invalidateModelQueries(client: QueryClient) {
  return Promise.all(
    modelDependentKeys.map((key) => client.invalidateQueries({ queryKey: [key] })),
  );
}

export function useModels() {
  return useQuery({
    queryKey: modelsQueryKey,
    queryFn: ({ signal }) => getModels(signal),
  });
}

export function useCreateModel() {
  const client = useQueryClient();
  return useMutation({ mutationFn: createModel, onSuccess: () => invalidateModelQueries(client) });
}

export function useUpdateModel() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateModelInput }) => updateModel(id, body),
    onSuccess: () => invalidateModelQueries(client),
  });
}

export function useDeleteModel() {
  const client = useQueryClient();
  return useMutation({ mutationFn: deleteModel, onSuccess: () => invalidateModelQueries(client) });
}
