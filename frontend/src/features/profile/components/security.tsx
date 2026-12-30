import { ChangePasswordForm } from "@/shared/auth/components/change-password-form";
import { ProfileSectionHeader } from "./section-header";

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
