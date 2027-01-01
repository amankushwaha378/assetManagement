import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { sessionKey } from "@/hooks/useAuth";
import { ApiError, errorMessage } from "@/lib/api";
import type { CreateUserInput, DirectoryFilters, UpdateUserInput } from "@/features/admin/users/lib/users.types";
import {
  createUser, getDirectoryCounts, getDirectoryUsers, getProfileAccess, getProfileRoleOptions, getUserDepartments,
  getUserDetails, getUserRoles, resetUserPassword, updateUser, updateUserRoles,
} from "@/services/users.service";

export function useDirectoryUsers(params: DirectoryFilters, page: number, pageSize: number) {
  return useQuery({
    queryKey: ["users", "directory", params, page, pageSize],
    queryFn: ({ signal }) => getDirectoryUsers(params, page, pageSize, signal),
    placeholderData: keepPreviousData,
  });
}

export function useDirectoryCounts() {
  return useQuery({
    queryKey: ["users", "directory-counts"],
    queryFn: ({ signal }) => getDirectoryCounts(signal),
  });
}

export function useDirectoryOptions() {
  const departments = useQuery({
    queryKey: ["departments", "workspace", undefined],
    queryFn: ({ signal }) => getUserDepartments(signal),
  });
  const roles = useQuery({
    queryKey: ["roles", "workspace", undefined],
    queryFn: ({ signal }) => getUserRoles(signal),
  });
  return { departments, roles };
}

export function useUserDetails(userId: number, enabled: boolean) {
  return useQuery({
    queryKey: ["users", "detail", userId],
    queryFn: ({ signal }) => getUserDetails(userId, signal),
    enabled,
    retry: (failures, error) =>
      failures < 2 && (!(error instanceof ApiError) || error.status >= 500),
  });
}

export function useProfileAccess(viewerId: number, enabled: boolean) {
  return useQuery({
    queryKey: ["users", "profile-access", viewerId],
    queryFn: ({ signal }) => getProfileAccess(signal),
    enabled,
  });
}

export function useUserProfileRoles(enabled: boolean) {
  return useQuery({
    queryKey: ["roles", "profile-options"],
    queryFn: ({ signal }) => getProfileRoleOptions(signal),
    enabled,
  });
}

function refreshAfterUserChange(client: QueryClient) {
  return client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== "session" });
}

// Temporary passwords are returned to the dialog without entering the mutation cache.
export function useCreateUser() {
  const client = useQueryClient();
  return async (body: CreateUserInput) => {
    const result = await createUser(body);
    void client.invalidateQueries({ queryKey: ["users"] });
    return result;
  };
}

export function useUpdateUser(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateUserInput) => updateUser(id, body),
    onSuccess: () => refreshAfterUserChange(client),
  });
}

export function useUpdateUserRoles(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (roleIds: number[]) => updateUserRoles(id, roleIds),
    onSuccess: () => refreshAfterUserChange(client),
  });
}

export function useResetUserPassword(userId: number, ownAccount: boolean) {
  const client = useQueryClient();
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState<string>();
  const [error, setError] = useState<string>();

  function clear() {
    if (password && ownAccount) {
      void client.invalidateQueries({ queryKey: sessionKey });
    }
    setPassword(undefined);
    setError(undefined);
  }

  async function reset() {
    setPending(true);
    setError(undefined);
    try {
      setPassword(await resetUserPassword(userId));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  return { pending, password, error, reset, clear };
}
