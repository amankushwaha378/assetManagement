import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api, errorMessage } from "@/services/api";
import { clearPrivateQueries, sessionKey } from "@/services/session";

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => api<null>("/auth/logout", { method: "POST" }),
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: sessionKey });
      queryClient.setQueryData(sessionKey, null);
      await clearPrivateQueries(queryClient);
      navigate("/login", { replace: true });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
