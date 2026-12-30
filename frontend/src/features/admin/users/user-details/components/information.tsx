import type { UserDetailsRecord } from "@/features/admin/users/lib/users.types";
import { stamp } from "@/lib/record-format";
import { RoleBadges } from "@/shared/account-display";
import { UserProfileLink } from "@/shared/user-profile-link";

export function ProfileInformation({ profile }: { profile: UserDetailsRecord }) {
  return (
    <section className="dash-panel" aria-labelledby="profile-information">
      <header className="dash-panel-header">
        <h2 id="profile-information" className="dash-title">User Information</h2>
      </header>
      <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-3 p-3 lg:p-5 @sm/user-record:grid-cols-2 @min-[64rem]/user-record:grid-cols-4">
        <div className="grid content-start gap-1">
          <dt className="dash-label">Department</dt>
          <dd className="text-sm wrap-anywhere">{profile.department?.name ?? "Unallocated"}</dd>
        </div>
        <div className="grid content-start gap-1">
          <dt className="dash-label">Reporting manager</dt>
          <dd className="text-sm wrap-anywhere"><UserProfileLink person={profile.department?.manager} /></dd>
        </div>
        <div className="grid content-start gap-1">
          <dt className="dash-label">Assigned roles</dt>
          <dd><RoleBadges roles={profile.roles.map(({ name }) => name)} /></dd>
        </div>
        <div className="grid content-start gap-1">
          <dt className="dash-label">Account created</dt>
          <dd className="text-sm">{stamp(profile.createdAt)}</dd>
        </div>
      </dl>
    </section>
  );
}
