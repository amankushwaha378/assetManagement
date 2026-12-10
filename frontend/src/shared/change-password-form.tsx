import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Circle, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { api, errorMessage } from "@/services/api";
import { sessionKey } from "@/services/session";
import { PasswordInput } from "@/shared/password-input";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password."),
  newPassword: z.string().min(6, "Enter at least six characters."),
  confirmPassword: z.string().min(1, "Confirm your new password."),
}).refine(({ currentPassword, newPassword }) => currentPassword !== newPassword, {
  path: ["newPassword"], message: "Choose a different password.",
}).refine(({ newPassword, confirmPassword }) => newPassword === confirmPassword, {
  path: ["confirmPassword"], message: "The passwords do not match.",
});

type PasswordFields = z.infer<typeof passwordSchema>;
const passwordFields = [
  { name: "currentPassword", label: "Current password", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm new password", autoComplete: "new-password" },
] as const;

export function ChangePasswordForm({ headingId, mandatory = false, disabled = false, onSignOut }: {
  headingId: string;
  mandatory?: boolean;
  disabled?: boolean;
  onSignOut?: () => void;
}) {
  const client = useQueryClient();
  const [revision, setRevision] = useState(0);
  const requirementsId = useId();
  const form = useForm<PasswordFields>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });
  const { errors, isDirty, isSubmitting } = form.formState;
  const [current, next] = useWatch({ control: form.control, name: ["currentPassword", "newPassword"] });
  const requirements = [
    { label: "At least 6 characters", met: next.length >= 6 },
    { label: "Different from your current password", met: Boolean(current && next && current !== next) },
  ];

  return <form noValidate aria-labelledby={headingId} className="grid gap-4"
    onSubmit={form.handleSubmit(async ({ currentPassword, newPassword }) => {
      try {
        await api("/auth/change-password", { method: "POST", body: { currentPassword, newPassword } });
        form.reset();
        setRevision((value) => value + 1);
        toast.success("Password updated");
        await client.invalidateQueries({ queryKey: sessionKey });
      } catch (error) {
        form.setError("root", { message: errorMessage(error) });
      }
    })}>
    <fieldset key={revision} disabled={isSubmitting || disabled} className="grid min-w-0 max-w-md gap-4">
      {passwordFields.map(({ name, label, autoComplete }) => (
        <PasswordInput key={name} {...form.register(name)} label={label} autoComplete={autoComplete}
          required error={errors[name]?.message} descriptionId={name === "newPassword" ? requirementsId : undefined} />
      ))}
    </fieldset>
    <div id={requirementsId} className="grid max-w-md gap-2 rounded-md border bg-muted/50 p-3">
      <p className="text-xs font-medium">Password Requirements</p>
      <ul className="grid gap-1.5">
        {requirements.map(({ label, met }) => {
          const Icon = met ? Check : Circle;
          return <li key={label} className={cn("flex items-center gap-2 text-xs", met ? "text-foreground" : "text-muted-foreground")}>
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            {label}{met && <span className="sr-only">, met</span>}
          </li>;
        })}
      </ul>
    </div>
    {errors.root?.message && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
    <div className={mandatory ? "grid gap-2" : "flex justify-end border-t pt-3"}>
      <Button type="submit" disabled={!isDirty || isSubmitting || disabled}>
        {isSubmitting && <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? "Updating…" : mandatory ? "Change Password & Continue" : "Update Password"}
      </Button>
      {onSignOut && <Button type="button" variant="ghost" disabled={isSubmitting || disabled} onClick={onSignOut}>Sign Out</Button>}
    </div>
  </form>;
}
