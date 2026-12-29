import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionKey } from "@/hooks/useAuth";
import type { User } from "@/features/auth/lib/auth.types";
import type { Profile } from "@/features/profile/lib/profile.types";
import { getProfile, updateProfile } from "@/services/profile.service";

const profileKey = (userId: number) => ["users", "me", userId] as const;

export function useProfile(userId: number) {
  return useQuery({
    queryKey: profileKey(userId),
    queryFn: ({ signal }) => getProfile(signal),
  });
}

export function useUpdateProfile(userId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (name) => {
      client.setQueryData<Profile>(
        profileKey(userId),
        (previous) => previous && { ...previous, ...name },
      );
      client.setQueryData<User | null>(
        sessionKey,
        (previous) => previous && { ...previous, ...name },
      );
      void client.invalidateQueries({
        queryKey: ["users"],
        predicate: (entry) => entry.queryKey[1] !== "me",
      });
    },
  });
}
