import { AuthCard } from "@/shared/auth/components/auth-card";
import { ChangePasswordForm } from "@/shared/auth/components/change-password-form";
import { useSignOut } from "@/hooks/useAuth";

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
