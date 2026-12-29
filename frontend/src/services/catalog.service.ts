import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { Row } from "@/shared/record-list";
import type { Named } from "@/shared/workflow-ui";
import type { Catalog } from "@/features/administration/lib/administration.types";

type CatalogValues = Record<string, unknown>;

export function getDepartments(signal: AbortSignal) {
  return loadRecords<Row>("/departments", signal);
}

export function getCategories(signal: AbortSignal) {
  return loadRecords<Row & Named>("/categories", signal);
}

export function getModels(signal: AbortSignal) {
  return loadRecords<Row>("/models", signal);
}

export function getDepartmentManagerOptions(signal: AbortSignal) {
  return loadRecords<Row>("/users", signal, { isActive: true, roleName: "MANAGER" });
}

export function createCatalogEntry(kind: Catalog, body: CatalogValues) {
  return api<unknown>(`/${kind}`, { method: "POST", body });
}

export function updateCatalogEntry(kind: Catalog, id: number, body: CatalogValues) {
  return api<unknown>(`/${kind}/${id}`, { method: "PUT", body });
}

export function deleteCatalogEntry(kind: Catalog, id: number) {
  return api<unknown>(`/${kind}/${id}`, { method: "DELETE" });
}
