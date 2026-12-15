import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";

interface RolePolicy {
  capabilities: Record<number, {
    name: string;
    description: string;
    scope: "ALL" | "TEAM" | "OWN" | "ASSIGNED";
  }[]>;
}

export const rolePolicyQuery = queryOptions({
  queryKey: ["roles", "policy"],
  queryFn: ({ signal }) =>
    api<RolePolicy>("/roles/policy", { signal }).then(({ data }) => data),
});
