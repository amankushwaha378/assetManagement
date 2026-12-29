import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { AssetSummary } from "@/lib/asset-records";
import type {
  CreateIncidentInput,
  CreateTaskInput,
  Report,
  ReviewIncidentInput,
  Staff,
  Task,
  UpdateTaskInput,
} from "@/features/maintenance/lib/maintenance.types";

export function getMaintenanceTasks(signal: AbortSignal) {
  return loadRecords<Task>("/maintenance-tasks", signal);
}

export function getIncidentReports(signal: AbortSignal) {
  return loadRecords<Report>("/damage-reports", signal);
}

export function getMaintenanceStaff(signal: AbortSignal) {
  return loadRecords<Staff>("/users", signal, { isActive: true });
}

export function getMaintenanceAssets(signal: AbortSignal) {
  return loadRecords<AssetSummary>("/assets", signal);
}

export function createMaintenanceTask(body: CreateTaskInput) {
  return api<unknown>("/maintenance-tasks", { method: "POST", body });
}

export function updateMaintenanceTask(id: number, body: UpdateTaskInput) {
  return api<unknown>('/maintenance-tasks/' + id, { method: "PATCH", body });
}

export function reportIncident(body: CreateIncidentInput) {
  return api<unknown>("/damage-reports", { method: "POST", body });
}

export function reviewIncident(id: number, body: ReviewIncidentInput) {
  return api<unknown>('/damage-reports/' + id + '/review', { method: "POST", body });
}
