import type {
  Category,
  CategoryRecord,
  CreateCategoryInput,
  UpdateCategoryInput,
} from "@/features/admin/categories/lib/types";
import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";

export function getCategories(signal: AbortSignal) {
  return loadRecords<Category>("/categories", signal);
}

export function createCategory(body: CreateCategoryInput) {
  return api<CategoryRecord>("/categories", { method: "POST", body });
}

export function updateCategory(id: number, body: UpdateCategoryInput) {
  return api<CategoryRecord>(`/categories/${id}`, { method: "PUT", body });
}

export function deleteCategory(id: number) {
  return api<{ id: number }>(`/categories/${id}`, { method: "DELETE" });
}
