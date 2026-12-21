import { AccountStatus, RoleBadges } from "@/features/accounts/components/account-display";
import { nameOf, stamp } from "@/lib/record-format";
import { DetailSection } from "@/shared/asset-ui";
import { RecordDetails } from "@/shared/record-details";
import { UserProfileLink } from "@/shared/user-profile-link";
import type { DirectoryUser } from "../api/users";

export function DirectoryUserDetails({ member, close, restoreFocus }: {
  member?: DirectoryUser;
  close: () => void;
  restoreFocus: () => void;
}) {
  return <RecordDetails title={member && nameOf(member)} description={member?.email}
    close={close} restoreFocus={restoreFocus}>
    {member && <DetailSection title="Account Information" fields={[
      { label: "Employee", value: <UserProfileLink person={member} /> },
      { label: "Department", value: member.departmentName },
      { label: "Roles", value: <RoleBadges roles={member.roles} /> },
      { label: "Status", value: <AccountStatus row={member} /> },
      { label: "Created", value: stamp(member.createdAt) },
    ]} />}
  </RecordDetails>;
}
