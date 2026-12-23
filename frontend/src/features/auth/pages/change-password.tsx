import { useSignOut } from "@/features/auth/hooks/use-sign-out";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";

export function ChangePassword() {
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
