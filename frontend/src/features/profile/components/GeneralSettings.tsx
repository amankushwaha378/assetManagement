import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, LoaderCircle, LockKeyhole } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { RequiredMark } from "@/components/forms/required-mark";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RoleBadges } from "@/shared/account-display";
import { shortDate } from "@/lib/record-format";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useUpdateProfile } from "../hooks/useProfile";
import { personalSchema, type PersonalInfo } from "../lib/profile.schema";
import type { Profile } from "../lib/profile.types";
import { ProfileSectionHeader } from "./ProfileSectionHeader";

function ProfileInput({
  label,
  error,
  readOnly,
  ...input
}: ComponentProps<typeof Input> & {
  label: string;
  error?: string;
}) {
  const id = useId();
  return (
    <div
      className="grid min-w-0 gap-1.5"
      data-invalid={Boolean(error) || undefined}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {input.required && <RequiredMark />}
        </Label>
        {readOnly && <ReadOnly />}
      </div>
      <Input
        {...input}
        id={id}
        readOnly={readOnly}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? id + "-error" : undefined}
        className={cn(
          "h-10",
          readOnly && "bg-muted text-muted-foreground dark:bg-muted",
        )}
      />
      {error && (
        <p id={id + "-error"} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function ReadOnly() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
      <LockKeyhole className="size-3" aria-hidden="true" />
      Read-only
    </span>
  );
}

function SettingsError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

function AccountDetail({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 content-start gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium wrap-anywhere">{children}</dd>
    </div>
  );
}

export function GeneralSettings({ profile }: { profile: Profile }) {
  const update = useUpdateProfile(profile.id);
  const form = useForm<PersonalInfo>({
    resolver: zodResolver(personalSchema),
    defaultValues: { firstName: profile.firstName, lastName: profile.lastName },
  });
  const { errors, isDirty, isSubmitting } = form.formState;
  const manager = profile.department?.manager;

  return (
    <div className="grid gap-4">
      <form
        noValidate
        aria-labelledby="profile-personal-info"
        className="dash-panel"
        onSubmit={form.handleSubmit(async (name) => {
          try {
            const data = await update.mutateAsync(name);
            form.reset(data);
            toast.success("Profile updated");
          } catch (error) {
            form.setError("root", { message: errorMessage(error) });
          }
        })}
      >
        <ProfileSectionHeader
          id="profile-personal-info"
          title="Personal information"
          description="Update the name shown in AssetFlow."
        />
        <div className="grid gap-3 p-3 sm:p-6 lg:gap-4">
          <SettingsError message={errors.root?.message} />
          <fieldset
            disabled={isSubmitting}
            className="grid min-w-0 items-start gap-3 lg:gap-4 @min-[30rem]:grid-cols-2"
          >
            <ProfileInput
              {...form.register("firstName")}
              label="First name"
              autoComplete="given-name"
              required
              error={errors.firstName?.message}
            />
            <ProfileInput
              {...form.register("lastName")}
              label="Last name"
              autoComplete="family-name"
              required
              error={errors.lastName?.message}
            />
            <div className="min-w-0 @min-[30rem]:col-span-2">
              <ProfileInput
                label="Email address"
                autoComplete="email"
                type="email"
                value={profile.email}
                readOnly
              />
            </div>
          </fieldset>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t px-3 py-2 sm:px-6 lg:py-3">
          <Button
            type="button"
            variant="outline"
            className="min-h-9 px-3 text-xs lg:min-h-11 lg:px-4 lg:text-sm"
            disabled={!isDirty || isSubmitting}
            onClick={() => form.reset()}
          >
            Discard changes
          </Button>
          <Button
            type="submit"
            className="min-h-9 px-3 text-xs lg:min-h-11 lg:px-4 lg:text-sm"
            disabled={!isDirty || isSubmitting}
          >
            {isSubmitting && (
              <LoaderCircle
                data-icon="inline-start"
                className="animate-spin"
                aria-hidden="true"
              />
            )}
            {isSubmitting ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
      <section aria-labelledby="profile-org-info" className="dash-panel">
        <ProfileSectionHeader
          id="profile-org-info"
          title="Organization information"
          description="Managed by your administrator."
        />
        <dl className="grid gap-x-4 gap-y-3 p-3 sm:p-6 lg:gap-y-5 @min-[30rem]:grid-cols-2">
          <AccountDetail label="Department">
            {profile.department?.name ?? "Unallocated"}
          </AccountDetail>
          <AccountDetail label="Reporting manager">
            {manager
              ? `${manager.firstName} ${manager.lastName}`
              : "Unassigned"}
          </AccountDetail>
          <AccountDetail label="Assigned roles">
            <RoleBadges roles={profile.roles} />
          </AccountDetail>
          <AccountDetail label="Member since">
            <time dateTime={profile.createdAt}>
              {shortDate(profile.createdAt)}
            </time>
          </AccountDetail>
        </dl>
      </section>
    </div>
  );
}
