import { api } from "@/lib/api";
import type { LoginValues } from "@/features/auth/lib/auth.schema";
import type { ChangePasswordInput, DemoAccount, User } from "@/features/auth/lib/auth.types";

export async function getSession(signal: AbortSignal) {
  const { data } = await api<User>("/auth/me", { signal });
  return data;
}

export function getDemoAccounts(signal: AbortSignal) {
  return api<DemoAccount[]>("/auth/demo-accounts", { signal });
}

export function signIn(body: LoginValues) {
  return api<unknown>("/auth/login", { method: "POST", body });
}

export async function signOut() {
  await api<null>("/auth/logout", { method: "POST" });
}

export function changePassword(body: ChangePasswordInput) {
  return api("/auth/change-password", { method: "POST", body });
}
