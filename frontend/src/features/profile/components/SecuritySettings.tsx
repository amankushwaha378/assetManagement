import { ChangePasswordForm } from "@/features/auth";
import { ProfileSectionHeader } from "./ProfileSectionHeader";

export function SecuritySettings() {
  return (
    <section aria-labelledby="profile-security" className="dash-panel">
      <ProfileSectionHeader
        id="profile-security"
        title="Change password"
        description="Use a password you don’t use for other accounts."
      />
      <ChangePasswordForm headingId="profile-security" layout="panel" />
    </section>
  );
}
