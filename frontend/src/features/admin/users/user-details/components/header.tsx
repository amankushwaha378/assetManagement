import { LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AssignmentFormDialog } from "@/features/assignments/components/form-dialog";
import type { User } from "@/shared/auth/lib/auth.types";
import type { UserDetailsRecord } from "@/features/admin/users/lib/users.types";
import { nameOf } from "@/lib/record-format";
import { AccountStatus } from "@/shared/account-display";
import { AccountActions } from "./account-actions";

export function ProfileHeader({
  profile, viewer, canAssign, canManageAccount, roles, retryRoles,
}: {
  profile: UserDetailsRecord;
  viewer: User;
  canAssign: boolean;
  canManageAccount: boolean;
  roles: { id: number; name: string }[];
  retryRoles?: () => void;
}) {
  const departmentName = profile.department?.name ?? null;
  return (
    <header className="dash-panel flex min-w-0 flex-col gap-3 p-3 lg:p-5 @min-[56rem]/user-record:flex-row @min-[56rem]/user-record:items-center @min-[56rem]/user-record:justify-between motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200">
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span aria-hidden="true" className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-md border bg-[var(--dash-raised)] font-heading text-base font-semibold text-primary">
          {profile.firstName.charAt(0)}{profile.lastName.charAt(0)}
        </span>
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="dash-mono">USR-{profile.id}</span>
            <AccountStatus row={profile} />
            {profile.isSuperAdmin && (
              <Badge variant="neutral"><LockKeyhole aria-hidden="true" /> Super Admin locked</Badge>
            )}
          </div>
          <h1 className="font-heading text-xl leading-tight font-semibold wrap-anywhere sm:text-2xl">{nameOf(profile)}</h1>
          <a href={`mailto:${profile.email}`} className="text-sm wrap-anywhere text-muted-foreground hover:text-primary hover:underline">
            {profile.email}
          </a>
        </div>
      </div>
      {(canAssign || canManageAccount) && (
        <div data-compact-workflow-actions className="flex min-w-0 flex-wrap items-center gap-2 @min-[56rem]/user-record:max-w-1/2 @min-[56rem]/user-record:justify-end">
          {canAssign && <AssignmentFormDialog user={viewer} assignee={{ ...profile, departmentName }} />}
          {canManageAccount && (
            <AccountActions
              row={{ ...profile, departmentName, roles: profile.roles.map(({ name }) => name) }}
              roles={roles}
              ownAccount={profile.id === viewer.id}
              retryRoles={retryRoles}
            />
          )}
        </div>
      )}
    </header>
  );
}
