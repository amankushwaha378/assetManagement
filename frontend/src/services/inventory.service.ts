import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { Person } from "@/lib/record-format";
import type { AssetDetail, AssetSummary, AssignmentSummary } from "@/lib/asset-records";
import type { Row } from "@/shared/record-values";
import type { Named } from "@/shared/workflow-ui";
import type { InventoryFilters, InventoryModel, RegisterAssetInput } from "@/features/inventory/lib/inventory.types";
import type { DamageRecord, RepairRecord, ReturnRecord, TransferRecord } from "@/features/inventory/lib/operational-records";

export function getInventory(filters: InventoryFilters, page: number, limit: number, signal: AbortSignal) {
  return api<AssetSummary[]>("/assets", { signal, params: { ...filters, page, limit } });
}

export function loadInventoryExport(filters: InventoryFilters) {
  return loadRecords<AssetSummary>("/assets", undefined, { ...filters });
}

export function getAssetDetail(id: string, signal: AbortSignal) {
  return api<AssetDetail>(`/assets/${encodeURIComponent(id)}`, { signal });
}

export async function getInventoryFacets(signal: AbortSignal) {
  const [categories, departments] = await Promise.all([
    api<Named[]>("/categories", { signal }),
    api<Named[]>("/departments", { signal }),
  ]);
  const toOption = ({ id, name }: Named) => ({ value: String(id), label: name });
  return { categories: categories.data.map(toOption), departments: departments.data.map(toOption) };
}

export function getRegistrationCategories(signal: AbortSignal) {
  return loadRecords<Named>("/categories", signal);
}

export function getRegistrationModels(categoryId: string, signal: AbortSignal) {
  return loadRecords<InventoryModel>("/models", signal, { categoryId });
}

export function getRegistrationDepartments(signal: AbortSignal) {
  return loadRecords<Named>("/departments", signal);
}

export function registerAsset(body: RegisterAssetInput) {
  return api<unknown>("/assets", { method: "POST", body });
}

export function getAssetReturns(assetId: string, signal: AbortSignal) {
  return loadRecords<ReturnRecord>("/returns", signal, { assetId });
}

export function getAssetIncidents(assetId: string, signal: AbortSignal) {
  return loadRecords<DamageRecord>("/damage-reports", signal, { assetId });
}

export function getAssetMaintenanceTasks(assetId: string, signal: AbortSignal) {
  return loadRecords<RepairRecord>("/maintenance-tasks", signal, { assetId });
}

export function getAssetTransfers(assetId: string, signal: AbortSignal) {
  return loadRecords<TransferRecord>("/transfers", signal, { assetId });
}

export function getAssetAssignmentHistory(assetId: string, signal: AbortSignal) {
  return loadRecords<AssignmentSummary>("/assignments", signal, { assetId });
}

export function getActiveInventoryStaff(signal: AbortSignal) {
  return loadRecords<Person & { email: string; roles: string[] }>("/users", signal, { isActive: true });
}

export function updateAsset(id: number, body: {
  condition?: string;
  purchaseDate?: string;
  purchaseCost?: number;
  warrantyExpiry?: string;
  status?: "RETIRED";
  retirementNotes?: string;
}) {
  return api<unknown>(`/assets/${id}`, { method: "PUT", body });
}

export function getInventoryEmployeeOptions(signal: AbortSignal) {
  return loadRecords<Row>("/users", signal, { isActive: true });
}

export function getInventoryDepartmentOptions(signal: AbortSignal) {
  return loadRecords<Row>("/departments", signal);
}
