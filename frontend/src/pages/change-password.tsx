import { useSignOut } from "@/hooks/use-sign-out";
import { AuthCard } from "@/shared/auth-card";
import { ChangePasswordForm } from "@/shared/change-password-form";

export function ChangePassword() {
  const signOut = useSignOut();
  return <AuthCard headingId="password-setup" title="Set your new password"
    description="Change your temporary password before continuing to AssetFlow.">
    <ChangePasswordForm headingId="password-setup" mandatory disabled={signOut.isPending}
      onSignOut={() => signOut.mutate()} />
  </AuthCard>;
}
