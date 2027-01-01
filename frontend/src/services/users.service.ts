import { api } from "@/lib/api";
import { loadRecords } from "@/services/load-records";
import type { Row } from "@/shared/record-values";
import type { Named } from "@/shared/workflow-ui";
import type { CreateUserInput, DirectoryFilters, DirectoryUser, UpdateUserInput, UserDetailsRecord } from "@/features/admin/users/lib/users.types";

export function getDirectoryUsers(params: DirectoryFilters, page: number, pageSize: number, signal: AbortSignal) {
  return api<DirectoryUser[]>("/users", {
    signal,
    params: { ...params, page, limit: pageSize },
  });
}

export async function getDirectoryCounts(signal: AbortSignal) {
  const [all, active] = await Promise.all([
    api<DirectoryUser[]>("/users", { signal, params: { limit: 1 } }),
    api<DirectoryUser[]>("/users", { signal, params: { limit: 1, isActive: true } }),
  ]);
  return { all: all.meta?.total, active: active.meta?.total };
}

export function loadDirectoryUsers(params: DirectoryFilters) {
  return loadRecords<DirectoryUser>("/users", undefined, { ...params });
}

export function getUserDepartments(signal: AbortSignal) {
  return loadRecords<Row & Named>("/departments", signal);
}

export function getUserRoles(signal: AbortSignal) {
  return loadRecords<Row & Named>("/roles", signal);
}

export async function getUserDetails(id: number, signal: AbortSignal) {
  const { data } = await api<UserDetailsRecord>(`/users/${id}`, { signal });
  return data;
}

export async function getProfileAccess(signal: AbortSignal) {
  const { data } = await api<number[]>("/users/profile-access", { signal });
  return data;
}

export async function getProfileRoleOptions(signal: AbortSignal) {
  const { data } = await api<Named[]>("/roles", { signal });
  return data;
}

export function createUser(body: CreateUserInput) {
  return api<unknown>("/users", { method: "POST", body });
}

export function updateUser(id: number, body: UpdateUserInput) {
  return api<unknown>(`/users/${id}`, { method: "PUT", body });
}

export function updateUserRoles(id: number, roleIds: number[]) {
  return api<unknown>(`/users/${id}/roles`, { method: "PUT", body: { roleIds } });
}

export async function resetUserPassword(userId: number) {
  const { data } = await api<{ temporaryPassword: string }>(
    `/users/${userId}/reset-password`,
    { method: "POST" },
  );
  return data.temporaryPassword;
}
