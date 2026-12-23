import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { loadRecords } from "@/lib/load-records";
import type { Person } from "@/lib/record-format";
import type { Named } from "@/shared/workflow-ui";

export interface DirectoryUser extends Person {
  email: string;
  departmentId: number | null;
  departmentName: string | null;
  isActive: boolean;
  isSuperAdmin: boolean;
  roles: string[];
  createdAt: string;
}

export type AssetIdentity = {
  id: number;
  assetTag: string;
  model: { manufacturer: string; modelName: string };
};
type Custody = {
  id: number;
  asset: AssetIdentity;
  assignedAt: string;
  returnedAt: string | null;
};

export interface UserDetailsRecord extends Omit<
  DirectoryUser,
  "roles" | "departmentName"
> {
  department: (Named & { manager: Person | null }) | null;
  roles: Named[];
  activeAssets: {
    assignmentId: number;
    assetId: number;
    assetTag: string;
    modelName: string;
    manufacturer: string;
    categoryName: string;
    assignedAt: string;
    expectedReturnDate: string | null;
    receiptConfirmed: boolean;
    pendingReturn: {
      id: number;
      status: string;
      expectedReturnDate: string | null;
    } | null;
  }[];
  requests: {
    id: number;
    createdAt: string;
    category: { name: string };
    status: string;
  }[];
  licenses: {
    id: number;
    assignedAt: string;
    license: { name: string; vendor: string; expiryDate: string | null };
  }[];
  custodyHistory: Custody[];
  maintenance: {
    id: number;
    asset: AssetIdentity;
    maintenanceType: string;
    status: string;
  }[];
  managedDepartments: (Named & { memberCount: number; assetCount: number })[];
}

interface DirectoryFilters {
  sort: string;
  search: string;
  departmentId: string;
  roleId: string;
  isActive: "" | "true" | "false";
}

export function directoryUsersQuery(
  params: DirectoryFilters,
  page: number,
  pageSize: number,
) {
  return queryOptions({
    queryKey: ["users", "directory", params, page, pageSize],
    queryFn: ({ signal }) =>
      api<DirectoryUser[]>("/users", {
        signal,
        params: { ...params, page, limit: pageSize },
      }),
    placeholderData: keepPreviousData,
  });
}

export const directoryCountsQuery = queryOptions({
  queryKey: ["users", "directory-counts"],
  queryFn: async ({ signal }) => {
    const [all, active] = await Promise.all([
      api<DirectoryUser[]>("/users", { signal, params: { limit: 1 } }),
      api<DirectoryUser[]>("/users", {
        signal,
        params: { limit: 1, isActive: true },
      }),
    ]);
    return { all: all.meta?.total, active: active.meta?.total };
  },
});

export function loadDirectoryUsers(params: DirectoryFilters) {
  return loadRecords<DirectoryUser>("/users", undefined, { ...params });
}

export function userDetailsQuery(userId: number, enabled: boolean) {
  return queryOptions({
    queryKey: ["users", "detail", userId],
    queryFn: ({ signal }) =>
      api<UserDetailsRecord>(`/users/${userId}`, { signal }).then(
        ({ data }) => data,
      ),
    enabled,
    retry: (failures, error) =>
      failures < 2 && (!(error instanceof ApiError) || error.status >= 500),
  });
}

export function userProfileRolesQuery(enabled: boolean) {
  return queryOptions({
    queryKey: ["roles", "profile-options"],
    queryFn: ({ signal }) =>
      api<Named[]>("/roles", { signal }).then(({ data }) => data),
    enabled,
  });
}

export async function resetUserPassword(userId: number) {
  const { data } = await api<{ temporaryPassword: string }>(
    `/users/${userId}/reset-password`,
    { method: "POST" },
  );
  return data.temporaryPassword;
}
