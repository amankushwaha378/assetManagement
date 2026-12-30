import { useParams } from "react-router-dom";
import { AccessDenied, ErrorState } from "@/components/common/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { isOperator } from "@/shared/auth/lib/permissions";
import type { User } from "@/shared/auth/lib/auth.types";
import { useUserDetails, useUserProfileRoles } from "@/hooks/useUsers";
import { ApiError, errorMessage } from "@/lib/api";
import { DetailBack } from "@/shared/detail-navigation";
import { ProfileHeader } from "./components/header";
import { ProfileInformation } from "./components/information";
import { UserRecords } from "./components/records";

export default function UserDetailsPage({ viewer }: { viewer: User }) {
  const { id } = useParams();
  const userId = Number(id);
  const validId = Boolean(id && /^\d+$/.test(id) && userId > 0 && userId <= 2_147_483_647);
  const query = useUserDetails(userId, validId);
  const profile = query.data;
  const canManageAccount = viewer.roles.includes("ADMIN") && Boolean(profile && !profile.isSuperAdmin);
  const roles = useUserProfileRoles(canManageAccount);
  const operator = isOperator(viewer);

  return (
    <div className="grid min-w-0 gap-y-3!">
      <DetailBack fallback="/admin/users" fallbackLabel="Back to Users" />
      {!validId ? (
        <ErrorState message="User not found." />
      ) : query.isError ? (
        query.error instanceof ApiError && query.error.status === 403 ? (
          <AccessDenied />
        ) : (
          <ErrorState message={errorMessage(query.error)} retry={() => void query.refetch()} />
        )
      ) : !profile ? (
        <Skeleton className="h-48" aria-label="Loading user details" />
      ) : (
        <div className="@container/user-record record-details grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:gap-5">
          <ProfileHeader
            key={profile.id}
            profile={profile}
            viewer={viewer}
            canAssign={operator && profile.isActive}
            canManageAccount={canManageAccount}
            roles={roles.data ?? []}
            retryRoles={roles.isError ? () => void roles.refetch() : undefined}
          />
          <ProfileInformation profile={profile} />
          <UserRecords key={profile.id} profile={profile} operator={operator} />
        </div>
      )}
    </div>
  );
}
