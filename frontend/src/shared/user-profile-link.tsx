import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { DetailLink } from "@/shared/detail-navigation";
import { type Person, nameOf } from "@/lib/record-format";

const ProfileAccess = createContext<(id: number) => boolean>(() => false);

export function UserProfileLinks({
  viewer,
  children,
}: {
  viewer: User;
  children: ReactNode;
}) {
  const operator = isOperator(viewer);
  const manager = viewer.roles.includes("MANAGER");
  const { data } = useQuery({
    queryKey: ["users", "profile-access", viewer.id],
    queryFn: ({ signal }) =>
      api<number[]>("/users/profile-access", { signal }).then(
        ({ data }) => data,
      ),
    enabled: manager && !operator,
  });
  const canOpen = useMemo(() => {
    const allowed = new Set(data);
    return (id: number) =>
      operator || (manager && (id === viewer.id || allowed.has(id)));
  }, [data, manager, operator, viewer.id]);
  return (
    <ProfileAccess.Provider value={canOpen}>{children}</ProfileAccess.Provider>
  );
}

export function UserProfileLink({
  person,
  userId = person?.id,
  label = nameOf(person),
  className,
  onNavigate,
}: {
  person?: Person | null;
  userId?: number | null;
  label?: string;
  className?: string;
  onNavigate?: () => void;
}) {
  const canOpen = useContext(ProfileAccess);
  const { pathname } = useLocation();
  const to = `/admin/users/${userId}`;
  if (!userId || !canOpen(userId) || pathname === to)
    return <span className={className}>{label}</span>;
  return (
    <DetailLink
      to={to}
      onClick={onNavigate}
      className={cn(
        "text-primary underline-offset-4 hover:underline focus-visible:underline",
        className,
      )}
    >
      {label}
    </DetailLink>
  );
}
