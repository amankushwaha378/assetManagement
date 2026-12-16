import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Circle, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { api, errorMessage } from "@/lib/api";
import { sessionKey } from "@/features/auth/session";
import { ConfirmSignOut } from "@/components/common/feedback";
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

export function ChangePasswordForm({ headingId, mandatory = false, disabled = false, onSignOut, layout = "default" }: {
  headingId: string;
  mandatory?: boolean;
  disabled?: boolean;
  onSignOut?: () => Promise<void>;
  layout?: "default" | "panel";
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

  const inPanel = layout === "panel";
  const passwordRequirements = (
    <div id={requirementsId} className={inPanel ? "pt-1" : "grid max-w-md gap-2 rounded-md border bg-muted/50 p-3"}>
      {!inPanel && <p className="text-xs font-medium">Password requirements</p>}
      <ul className={inPanel ? "flex flex-wrap gap-x-4 gap-y-1.5" : "grid gap-1.5"}>
        {requirements.map(({ label, met }) => {
          const Icon = met ? Check : Circle;
          return <li key={label} className={cn("flex min-w-0 items-center gap-1.5 text-xs", met ? "text-foreground" : "text-muted-foreground")}>
            <Icon className={cn("size-3.5 shrink-0", inPanel && met && "text-primary")} aria-hidden="true" />
            {label}{met && <span className="sr-only">, met</span>}
          </li>;
        })}
      </ul>
    </div>
  );

  return <form noValidate aria-labelledby={headingId} className="grid"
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
    <div className={cn("grid gap-4", inPanel ? "p-3 sm:p-6" : "pb-4")}>
      <fieldset key={revision} disabled={isSubmitting || disabled} className={cn("grid min-w-0 gap-4", !inPanel && "max-w-md")}>
        {passwordFields.map(({ name, label, autoComplete }) => (
          <PasswordInput key={name} {...form.register(name)} label={label} autoComplete={autoComplete}
            required error={errors[name]?.message} descriptionId={name === "newPassword" ? requirementsId : undefined}
            layout={inPanel ? "settings-row" : "default"} hint={inPanel && name === "newPassword" ? passwordRequirements : undefined} />
        ))}
      </fieldset>
      {!inPanel && passwordRequirements}
      {errors.root?.message && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
    </div>
    <div className={cn(mandatory ? "grid gap-2" : "flex justify-end border-t", inPanel ? "px-3 py-2 sm:px-6 lg:py-3" : !mandatory && "pt-4")}>
      <Button type="submit" className={inPanel ? "min-h-9 w-full px-3 text-xs lg:min-h-11 lg:px-4 lg:text-sm @min-[36rem]:w-auto" : undefined} disabled={!isDirty || isSubmitting || disabled}>
        {isSubmitting && <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? "Updating…" : mandatory ? "Change Password & Continue" : "Update password"}
      </Button>
      {onSignOut && <ConfirmSignOut onConfirm={onSignOut}
        trigger={<Button type="button" variant="ghost" disabled={isSubmitting || disabled}>Sign out</Button>} />}
    </div>
  </form>;
}
