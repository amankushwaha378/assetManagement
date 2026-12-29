import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type {
  CreateDepartmentInput,
  UpdateDepartmentInput,
} from "@/features/admin/departments/lib/types";
import {
  createDepartment,
  deleteDepartment,
  getDepartmentManagerOptions,
  getDepartments,
  updateDepartment,
} from "@/services/departments.service";

export const departmentsQueryKey = ["departments", "workspace", undefined] as const;
export const departmentManagerOptionsQueryKey = ["departments", "manager-options"] as const;

const DEPARTMENT_DEPENDENT_KEYS = [
  "departments",
  "users",
  "assets",
  "assignments",
  "requests",
  "returns",
  "transfers",
  "reports",
  "dashboard",
] as const;

function invalidateDepartmentQueries(client: QueryClient) {
  return Promise.all(
    DEPARTMENT_DEPENDENT_KEYS.map((key) =>
      client.invalidateQueries({ queryKey: [key] }),
    ),
  );
}

export function useDepartments(enabled = true) {
  return useQuery({
    queryKey: departmentsQueryKey,
    queryFn: ({ signal }) => getDepartments(signal),
    enabled,
  });
}

export function useDepartmentManagerOptions() {
  return useQuery({
    queryKey: departmentManagerOptionsQueryKey,
    queryFn: ({ signal }) => getDepartmentManagerOptions(signal),
  });
}

export function useCreateDepartment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateDepartmentInput) => createDepartment(body),
    onSuccess: () => invalidateDepartmentQueries(client),
  });
}

export function useUpdateDepartment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateDepartmentInput }) =>
      updateDepartment(id, body),
    onSuccess: () => invalidateDepartmentQueries(client),
  });
}

export function useDeleteDepartment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteDepartment(id),
    onSuccess: () => invalidateDepartmentQueries(client),
  });
}
