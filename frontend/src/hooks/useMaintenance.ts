import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { ReviewIncidentInput, UpdateTaskInput } from "@/features/maintenance/lib/maintenance.types";
import {
  createMaintenanceTask,
  getIncidentReports,
  getMaintenanceAssets,
  getMaintenanceStaff,
  getMaintenanceTasks,
  reportIncident,
  reviewIncident,
  updateMaintenanceTask,
} from "@/services/maintenance.service";

export function useMaintenanceTasks() {
  return useQuery({
    queryKey: ["maintenance-tasks", "workspace", undefined],
    queryFn: ({ signal }) => getMaintenanceTasks(signal),
  });
}

export function useIncidentReports(enabled: boolean) {
  return useQuery({
    queryKey: ["damage-reports", "workspace", undefined],
    queryFn: ({ signal }) => getIncidentReports(signal),
    enabled,
  });
}

export function useMaintenanceStaff(enabled: boolean) {
  return useQuery({
    queryKey: ["users", "workspace", { isActive: true }],
    queryFn: ({ signal }) => getMaintenanceStaff(signal),
    enabled,
  });
}

export function useMaintenanceAssets(enabled: boolean) {
  return useQuery({
    queryKey: ["assets", "workspace", undefined],
    queryFn: ({ signal }) => getMaintenanceAssets(signal),
    enabled,
  });
}

function refreshMaintenanceWorkspace(client: QueryClient) {
  return client.invalidateQueries({
    predicate: ({ queryKey }) => queryKey[0] !== "session",
  });
}

export function useCreateMaintenanceTask() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createMaintenanceTask,
    onSuccess: () => refreshMaintenanceWorkspace(client),
  });
}

export function useUpdateMaintenanceTask(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateTaskInput) => updateMaintenanceTask(id, body),
    onSuccess: () => refreshMaintenanceWorkspace(client),
  });
}

export function useReportIncident() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: reportIncident,
    onSuccess: () => refreshMaintenanceWorkspace(client),
  });
}

export function useReviewIncident(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ReviewIncidentInput) => reviewIncident(id, body),
    onSuccess: () => refreshMaintenanceWorkspace(client),
  });
}
