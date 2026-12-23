import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { clearPrivateQueries, sessionKey } from "@/features/auth/session";

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async () => {
      await api<null>("/auth/logout", { method: "POST" });
    },
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: sessionKey });
      queryClient.setQueryData(sessionKey, null);
      await clearPrivateQueries(queryClient);
      navigate("/login", { replace: true });
    },
  });
}
