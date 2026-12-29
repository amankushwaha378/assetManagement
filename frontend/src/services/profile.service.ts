import { api } from "@/lib/api";
import type { Profile } from "@/features/profile/lib/profile.types";

export async function getProfile(signal: AbortSignal) {
  const { data } = await api<Profile>("/users/me", { signal });
  return data;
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
