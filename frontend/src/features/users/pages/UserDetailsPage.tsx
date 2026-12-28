import { UserProfileLink } from "@/shared/user-profile-link";
import { LockKeyhole } from "lucide-react";
import { useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AccountStatus,
  RoleBadges,
} from "@/features/accounts";
import { AccountActions } from "../components/account-actions";
import { AssignAssetDialog as AssignAsset } from "@/features/assignments";
import { ApiError, errorMessage } from "@/lib/api";
import { isOperator, type User } from "@/features/auth";
import { DetailBack } from "@/shared/detail-navigation";
import { AccessDenied, ErrorState } from "@/components/common/feedback";
import { useUserDetails, useUserProfileRoles } from "../hooks/useUsers";
import { UserRecords } from "../components/UserRecords";
import { stamp, nameOf } from "@/lib/record-format";

export default function UserDetailsPage({ viewer }: { viewer: User }) {
  const { id } = useParams();
  const userId = Number(id);
  const validId = Boolean(
    id && /^\d+$/.test(id) && userId > 0 && userId <= 2_147_483_647,
  );
  const query = useUserDetails(userId, validId);
  const profile = query.data;
  const operator = isOperator(viewer);
  const canManageAccount =
    viewer.roles.includes("ADMIN") && Boolean(profile && !profile.isSuperAdmin);
  const roles = useUserProfileRoles(canManageAccount);
  const profileName = profile && nameOf(profile);

  return (
    <div className="grid min-w-0 gap-y-3!">
      <DetailBack fallback="/admin/users" fallbackLabel="Back to Users" />
      {!validId ? (
        <ErrorState message="User not found." />
      ) : query.isError ? (
        query.error instanceof ApiError && query.error.status === 403 ? (
          <AccessDenied />
        ) : (
          <ErrorState
            message={errorMessage(query.error)}
            retry={() => void query.refetch()}
          />
        )
      ) : !profile ? (
        <Skeleton className="h-48" aria-label="Loading user details" />
      ) : (
        <div className="@container/user-record record-details grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:gap-5">
          <header className="dash-panel flex min-w-0 flex-col gap-3 p-3 lg:p-5 @min-[56rem]/user-record:flex-row @min-[56rem]/user-record:items-center @min-[56rem]/user-record:justify-between motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200">
            <div className="flex min-w-0 flex-1 items-start gap-3.5">
              <span
                aria-hidden="true"
                className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-md border bg-[var(--dash-raised)] font-heading text-base font-semibold text-primary"
              >
                {profile.firstName.charAt(0)}
                {profile.lastName.charAt(0)}
              </span>
              <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="dash-mono">USR-{profile.id}</span>
                  <AccountStatus row={profile} />
                  {profile.isSuperAdmin && (
                    <Badge variant="neutral">
                      <LockKeyhole aria-hidden="true" /> Super Admin locked
                    </Badge>
                  )}
                </div>
                <h1 className="font-heading text-xl leading-tight font-semibold wrap-anywhere sm:text-2xl">
                  {profileName}
                </h1>
                <a
                  href={`mailto:${profile.email}`}
                  className="text-sm wrap-anywhere text-muted-foreground hover:text-primary hover:underline"
                >
                  {profile.email}
                </a>
              </div>
            </div>
            {((operator && profile.isActive) || canManageAccount) && (
              <div
                data-compact-workflow-actions
                className="flex min-w-0 flex-wrap items-center gap-2 @min-[56rem]/user-record:max-w-1/2 @min-[56rem]/user-record:justify-end"
              >
                {operator && profile.isActive && (
                  <AssignAsset
                    key={`assign-${profile.id}`}
                    user={viewer}
                    assignee={{
                      ...profile,
                      departmentName: profile.department?.name ?? null,
                    }}
                  />
                )}
                {canManageAccount && (
                  <AccountActions
                    key={`actions-${profile.id}`}
                    row={{
                      ...profile,
                      roles: profile.roles.map(({ name }) => name),
                      departmentName: profile.department?.name ?? null,
                    }}
                    roles={roles.data ?? []}
                    ownAccount={profile.id === viewer.id}
                    retryRoles={
                      roles.isError ? () => void roles.refetch() : undefined
                    }
                  />
                )}
              </div>
            )}
          </header>
          <section className="dash-panel" aria-labelledby="profile-information">
            <header className="dash-panel-header">
              <h2 id="profile-information" className="dash-title">
                User Information
              </h2>
            </header>
            <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-3 p-3 lg:p-5 @sm/user-record:grid-cols-2 @min-[64rem]/user-record:grid-cols-4">
              <div className="grid content-start gap-1">
                <dt className="dash-label">Department</dt>
                <dd className="text-sm wrap-anywhere">
                  {profile.department?.name ?? "Unallocated"}
                </dd>
              </div>
              <div className="grid content-start gap-1">
                <dt className="dash-label">Reporting manager</dt>
                <dd className="text-sm wrap-anywhere">
                  <UserProfileLink person={profile.department?.manager} />
                </dd>
              </div>
              <div className="grid content-start gap-1">
                <dt className="dash-label">Assigned roles</dt>
                <dd>
                  <RoleBadges roles={profile.roles.map(({ name }) => name)} />
                </dd>
              </div>
              <div className="grid content-start gap-1">
                <dt className="dash-label">Account created</dt>
                <dd className="text-sm">{stamp(profile.createdAt)}</dd>
              </div>
            </dl>
          </section>
          <UserRecords
            key={profile.id}
            profile={profile}
            operator={operator}
          />
        </div>
      )}
    </div>
  );
}
