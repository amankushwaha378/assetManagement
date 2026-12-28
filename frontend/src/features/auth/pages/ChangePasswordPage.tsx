import { useSignOut } from "../hooks/useAuth";
import { AuthCard } from "../components/auth-card";
import { ChangePasswordForm } from "../components/change-password-form";

export function ChangePasswordPage() {
  const signOut = useSignOut();
  return (
    <AuthCard
      headingId="password-setup"
      title="Set your new password"
      description="Change your temporary password before continuing to AssetFlow."
    >
      <ChangePasswordForm
        headingId="password-setup"
        mandatory
        disabled={signOut.isPending}
        onSignOut={signOut.mutateAsync}
      />
    </AuthCard>
  );
}
