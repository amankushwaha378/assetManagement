import { useRecords } from "@/shared/workflow-ui";
import type { Staff, Task } from "../maintenance-records";

export function useMaintenanceTasks() {
  return useRecords<Task>("/maintenance-tasks");
}

export function useMaintenanceStaff(enabled: boolean) {
  return useRecords<Staff>("/users", enabled, { isActive: true });
}
