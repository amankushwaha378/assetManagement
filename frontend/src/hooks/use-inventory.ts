import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCreateAssignment } from "@/hooks/useAssignments";
import { useCreateMaintenanceTask } from "@/hooks/useMaintenance";
import { useCreateTransfer } from "@/hooks/useTransfers";
import type { InventoryFilters } from "@/features/inventory/lib/inventory.types";
import {
  getActiveInventoryStaff, getAssetAssignmentHistory, getAssetDetail, getAssetIncidents, getAssetMaintenanceTasks,
  getAssetReturns, getAssetTransfers, getInventory, getInventoryFacets, getRegistrationCategories,
  getRegistrationDepartments, getRegistrationModels, registerAsset, updateAsset,
} from "@/services/inventory.service";

export function useInventory(filters: InventoryFilters, page: number, pageSize: number) {
  return useQuery({
    queryKey: ["assets", "inventory", filters, page, pageSize],
    queryFn: ({ signal }) => getInventory(filters, page, pageSize, signal),
    placeholderData: keepPreviousData,
  });
}

export function assetDetailQuery(id: string) {
  return queryOptions({
    queryKey: ["assets", "detail", id],
    queryFn: ({ signal }) => getAssetDetail(id, signal),
  });
}

export function useAssetDetail(id: string) {
  return useQuery(assetDetailQuery(id));
}

export function useInventoryFacets(open: boolean) {
  return useQuery({
    queryKey: ["assets", "inventory-facets"],
    queryFn: ({ signal }) => getInventoryFacets(signal),
    enabled: open,
  });
}

export function useRegistrationOptions(open: boolean, categoryId: string) {
  const categories = useQuery({
    queryKey: ["categories", "workspace", undefined],
    queryFn: ({ signal }) => getRegistrationCategories(signal),
    enabled: open,
  });
  const models = useQuery({
    queryKey: ["models", "workspace", { categoryId }],
    queryFn: ({ signal }) => getRegistrationModels(categoryId, signal),
    enabled: open && Boolean(categoryId),
  });
  const departments = useQuery({
    queryKey: ["departments", "workspace", undefined],
    queryFn: ({ signal }) => getRegistrationDepartments(signal),
    enabled: open,
  });
  return { categories, models, departments };
}

export function useRegisterAsset() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: registerAsset,
    onSuccess: () => client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== "session" }),
  });
}

export function useUpdateAsset(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Parameters<typeof updateAsset>[1]) => updateAsset(id, body),
    onSuccess: () => client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== "session" }),
  });
}

export function useAssetLifecycleRecords(assetId: string, enabled: boolean) {
  const params = { assetId };
  const returns = useQuery({
    queryKey: ["returns", "workspace", params],
    queryFn: ({ signal }) => getAssetReturns(assetId, signal),
    enabled,
  });
  const reports = useQuery({
    queryKey: ["damage-reports", "workspace", params],
    queryFn: ({ signal }) => getAssetIncidents(assetId, signal),
    enabled,
  });
  const tasks = useQuery({
    queryKey: ["maintenance-tasks", "workspace", params],
    queryFn: ({ signal }) => getAssetMaintenanceTasks(assetId, signal),
    enabled,
  });
  const transfers = useQuery({
    queryKey: ["transfers", "workspace", params],
    queryFn: ({ signal }) => getAssetTransfers(assetId, signal),
    enabled,
  });
  return { returns, reports, tasks, transfers };
}

export function useAssetAssignmentHistory(assetId: string) {
  return useQuery({
    queryKey: ["assignments", "workspace", { assetId }],
    queryFn: ({ signal }) => getAssetAssignmentHistory(assetId, signal),
  });
}

export function useActiveInventoryStaff(enabled = true) {
  return useQuery({
    queryKey: ["users", "workspace", { isActive: true }],
    queryFn: ({ signal }) => getActiveInventoryStaff(signal),
    enabled,
  });
}

export function useInventoryAssetActions(id: number) {
  const assignment = useCreateAssignment();
  const transfer = useCreateTransfer();
  const task = useCreateMaintenanceTask();
  const asset = useUpdateAsset(id);

  return {
    assign: (body: Record<string, unknown>) => assignment.mutateAsync({
      assetId: id,
      assignedTo: body.assignedTo as number,
      assignmentReason: body.assignmentReason as string,
      expectedReturnDate: body.expectedReturnDate as string | undefined,
    }),
    transfer: (body: Record<string, unknown>) => transfer.mutateAsync({
      assetId: id,
      toDepartmentId: body.toDepartmentId as number,
      transferReason: body.transferReason as string,
    }),
    maintain: (body: Record<string, unknown>) => task.mutateAsync({
      assetId: id,
      maintenanceType: body.maintenanceType as string,
      description: body.description as string,
      technicianId: body.technicianId as number | undefined,
      cost: body.cost as number | undefined,
    }),
    retire: (body: Record<string, unknown>) => asset.mutateAsync({
      status: "RETIRED",
      retirementNotes: body.retirementNotes as string | undefined,
    }),
  };
}
