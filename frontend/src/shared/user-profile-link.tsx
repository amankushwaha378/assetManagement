import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useProfileAccess } from "@/hooks/useUsers";
import { cn } from "@/lib/utils";
import { isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { DetailLink } from "@/shared/detail-navigation";
import { type Person, nameOf } from "@/lib/record-format";

const ProfileAccess = createContext<(id: number) => boolean>(() => false);

export function UserProfileLinksProvider({
  viewer,
  children,
}: {
  viewer: User;
  children: ReactNode;
}) {
  const operator = isOperator(viewer);
  const manager = viewer.roles.includes("MANAGER");

  const { data: accessibleUserIds } = useProfileAccess(
    viewer.id,
    manager && !operator,
  );

  const canOpen = useMemo(() => {
    const allowedUserIds = new Set(accessibleUserIds);

    return (userId: number) => {
      if (operator) {
        return true;
      }

      if (!manager) {
        return false;
      }

      if (userId === viewer.id) {
        return true;
      }

      return allowedUserIds.has(userId);
    };
  }, [accessibleUserIds, manager, operator, viewer.id]);

  return (
    <ProfileAccess.Provider value={canOpen}>
      {children}
    </ProfileAccess.Provider>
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

  if (!userId) {
    return <span className={className}>{label}</span>;
  }

  const profilePath = `/admin/users/${userId}`;

  if (!canOpen(userId)) {
    return <span className={className}>{label}</span>;
  }

  if (pathname === profilePath) {
    return <span className={className}>{label}</span>;
  }

  return (
    <DetailLink
      to={profilePath}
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