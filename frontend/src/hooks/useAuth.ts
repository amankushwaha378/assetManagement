import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type Query,
  type QueryClient,
} from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ApiError } from "@/lib/api";
import type { LoginValues } from "@/features/auth/lib/auth.schema";
import type { ChangePasswordInput, User } from "@/features/auth/lib/auth.types";
import {
  changePassword,
  getDemoAccounts,
  getSession,
  signIn,
  signOut,
} from "@/services/auth.service";

export const sessionKey = ["session"] as const;

export async function clearPrivateQueries(client: QueryClient) {
  const predicate = (query: Query) =>
    query.queryKey[0] !== sessionKey[0] && !query.meta?.public;
  await client.cancelQueries({ predicate });
  client.removeQueries({ predicate });
}

const sessionQuery = queryOptions({
  queryKey: sessionKey,
  queryFn: async ({ signal, client }) => {
    try {
      return await getSession(signal);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        if (client.getQueryData<User | null>(sessionKey))
          await clearPrivateQueries(client);
        return null;
      }
      throw error;
    }
  },
  retry: false,
  refetchOnWindowFocus: "always",
});

export function useSession() {
  return useQuery(sessionQuery);
}

export function useDemoAccounts() {
  return useQuery({
    queryKey: ["demo-accounts"],
    queryFn: ({ signal }) => getDemoAccounts(signal),
    enabled: import.meta.env.DEV,
    meta: { public: true },
    retry: false,
    refetchOnWindowFocus: false,
  });
}

// Keep submitted passwords in the form request instead of TanStack's mutation cache.
export function useSignIn() {
  const queryClient = useQueryClient();

  return async (body: LoginValues) => {
    await signIn(body);
    await queryClient.cancelQueries({ queryKey: sessionKey });
    await clearPrivateQueries(queryClient);
    await queryClient.invalidateQueries({
      queryKey: sessionKey,
      refetchType: "none",
    });
    const user = await queryClient.fetchQuery(sessionQuery);
    if (!user) throw new Error("The login session could not be established.");
    return user;
  };
}

export function useChangePassword(onPasswordChanged: () => void) {
  const queryClient = useQueryClient();

  return async (body: ChangePasswordInput) => {
    await changePassword(body);
    onPasswordChanged();
    await queryClient.invalidateQueries({ queryKey: sessionKey });
  };
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: signOut,
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: sessionKey });
      queryClient.setQueryData(sessionKey, null);
      await clearPrivateQueries(queryClient);
      navigate("/login", { replace: true });
    },
  });
}
