import { queryOptions } from "@tanstack/react-query";
import type { User } from "@/features/auth/session";
import { api } from "@/lib/api";

export interface Profile extends Pick<
  User,
  "id" | "firstName" | "lastName" | "email" | "roles"
> {
  department: {
    name: string;
    manager: Pick<User, "firstName" | "lastName"> | null;
  } | null;
  isActive: boolean;
  createdAt: string;
}

export function profileQuery(userId: number) {
  return queryOptions({
    queryKey: ["users", "me", userId] as const,
    queryFn: ({ signal }) =>
      api<Profile>("/users/me", { signal }).then(({ data }) => data),
  });
}

export async function updateProfile(
  name: Pick<Profile, "firstName" | "lastName">,
) {
  const { data } = await api<Pick<Profile, "firstName" | "lastName">>(
    "/users/me",
    {
      method: "PUT",
      body: name,
    },
  );
  return data;
}
