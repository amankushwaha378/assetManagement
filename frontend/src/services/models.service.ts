import type { CreateModelInput, Model, ModelRecord, UpdateModelInput } from "@/features/admin/models/lib/types";
import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";

export function getModels(signal: AbortSignal) {
  return loadRecords<Model>("/models", signal);
}

export function createModel(body: CreateModelInput) {
  return api<ModelRecord>("/models", { method: "POST", body });
}

export function updateModel(id: number, body: UpdateModelInput) {
  return api<ModelRecord>(`/models/${id}`, { method: "PUT", body });
}

export function deleteModel(id: number) {
  return api<{ id: number }>(`/models/${id}`, { method: "DELETE" });
}
