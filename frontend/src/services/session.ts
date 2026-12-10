import { queryOptions, type Query, type QueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  departmentName?: string | null;
  roles: string[];
  mustChangePassword: boolean;
  sessionVersion: number;
}

export const sessionKey = ["session"] as const;

export async function clearPrivateQueries(client: QueryClient) {
  const predicate = (query: Query) => query.queryKey[0] !== sessionKey[0] && !query.meta?.public;
  await client.cancelQueries({ predicate });
  client.removeQueries({ predicate });
}

export const sessionQuery = queryOptions({
  queryKey: sessionKey,
  queryFn: async ({ signal, client }) => {
    try {
      return (await api<User>("/auth/me", { signal })).data;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        if (client.getQueryData<User | null>(sessionKey)) await clearPrivateQueries(client);
        return null;
      }
      throw error;
    }
  },
  retry: false,
  refetchOnWindowFocus: "always",
});

export function isOperator(user: User) {
  return user.roles.some((role) => role === "ADMIN" || role === "ASSET_MANAGER");
}

export function canViewUserProfiles(user: User) {
  return isOperator(user) || user.roles.includes("MANAGER");
}

export function canApproveRequests(user: User) {
  return user.roles.some((role) => role === "ADMIN" || role === "MANAGER");
}
