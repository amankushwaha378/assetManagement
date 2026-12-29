import type {
  CreateDepartmentInput,
  Department,
  DepartmentManager,
  UpdateDepartmentInput,
} from "@/features/admin/departments/lib/types";
import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";

export function getDepartments(signal: AbortSignal) {
  return loadRecords<Department>("/departments", signal);
}

export function getDepartmentManagerOptions(signal: AbortSignal) {
  return loadRecords<DepartmentManager>("/users", signal, {
    isActive: true,
    roleName: "MANAGER",
  });
}

export function createDepartment(body: CreateDepartmentInput) {
  return api<Department>("/departments", { method: "POST", body });
}

export function updateDepartment(id: number, body: UpdateDepartmentInput) {
  return api<Department>(`/departments/${id}`, { method: "PUT", body });
}

export function deleteDepartment(id: number) {
  return api<{ id: number }>(`/departments/${id}`, { method: "DELETE" });
}
