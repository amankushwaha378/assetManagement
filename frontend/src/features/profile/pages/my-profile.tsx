import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  CircleAlert,
  LoaderCircle,
  LockKeyhole,
  Monitor,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { RadioGroup, Tabs } from "radix-ui";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequiredMark } from "@/components/forms/required-mark";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  AccountStatus,
  RoleBadges,
} from "@/features/accounts/components/account-display";
import { errorMessage } from "@/lib/api";
import { shortDate } from "@/features/dashboard/api/dashboard";
import { sessionKey, type User } from "@/features/auth/session";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { ErrorState } from "@/components/common/feedback";
import { themeOptions } from "@/shared/theme";
import { WorkflowHeader } from "@/shared/workflow-ui";
import { usePreferences } from "@/store/preferences";
import { profileQuery, updateProfile, type Profile } from "../api/profile";

const personalSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, "Enter at least two characters for your first name.")
    .max(100),
  lastName: z
    .string()
    .trim()
    .min(2, "Enter at least two characters for your last name.")
    .max(100),
});
type PersonalInfo = z.infer<typeof personalSchema>;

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

function ProfileSectionHeader({
  id,
  title,
  description,
}: {
  id: string;
  title: string;
  description: string;
}) {
  return (
    <header className="grid gap-1 border-b px-3 py-2.5 sm:px-6 lg:py-4">
      <h2 id={id} className="font-heading text-base leading-5 font-semibold">
        {title}
      </h2>
      <p className="text-xs leading-5 text-muted-foreground lg:text-sm">
        {description}
      </p>
    </header>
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

function GeneralSettings({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: (name: PersonalInfo) => void;
}) {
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
            const data = await updateProfile(name);
            form.reset(data);
            onSaved(data);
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

function SecuritySettings() {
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

const profileTabs = [
  { value: "general", label: "General", icon: UserRound },
  { value: "security", label: "Security", icon: ShieldCheck },
  { value: "preferences", label: "Preferences", icon: Monitor },
] as const;

function ThemePreview({
  theme,
}: {
  theme: (typeof themeOptions)[number]["value"];
}) {
  const panes = theme === "system" ? ["light", "dark"] : [theme];

  return (
    <span
      aria-hidden="true"
      className="flex h-14 overflow-hidden rounded-sm border border-border @min-[32rem]:h-21"
    >
      {panes.map((pane) => (
        <span
          key={pane}
          className={cn(
            "grid min-w-0 flex-1 grid-cols-[26%_1fr]",
            pane === "dark"
              ? "bg-[#131316] text-[#acc7ff]"
              : "bg-slate-50 text-blue-600",
          )}
        >
          <span
            className={cn(
              "border-e p-2",
              pane === "dark"
                ? "border-slate-700 bg-[#1b1b1e]"
                : "border-slate-200 bg-white",
            )}
          >
            <span className="block h-1 w-full max-w-4 rounded-full bg-current" />
          </span>
          <span className="flex min-w-0 flex-col items-start justify-center gap-1.5 px-2 @min-[32rem]:px-3">
            <span className="h-1 w-1/2 rounded-full bg-current" />
            <span className="h-1 w-3/4 rounded-full bg-current opacity-25" />
            <span className="h-1 w-2/3 rounded-full bg-current opacity-25" />
          </span>
        </span>
      ))}
    </span>
  );
}

function PreferenceSettings() {
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);

  return (
    <section aria-labelledby="profile-appearance" className="dash-panel">
      <ProfileSectionHeader
        id="profile-appearance"
        title="Appearance"
        description="Changes apply immediately in this browser. System follows your device setting."
      />
      <RadioGroup.Root
        aria-labelledby="profile-appearance"
        value={theme}
        className="grid gap-2 p-3 sm:p-6 lg:gap-3 @min-[32rem]:grid-cols-3"
        onValueChange={(value) => {
          const selected = themeOptions.find(
            (option) => option.value === value,
          );
          if (selected) setTheme(selected.value);
        }}
      >
        {themeOptions.map(({ value, label, icon: Icon }) => (
          <RadioGroup.Item
            key={value}
            value={value}
            className="group grid min-h-12 min-w-0 cursor-pointer grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3 rounded-md border bg-background p-2 text-left text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=checked]:border-primary data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground @min-[32rem]:grid-cols-1"
          >
            <ThemePreview theme={value} />
            <span className="flex min-w-0 items-center gap-2 pe-1 @min-[32rem]:px-1 @min-[32rem]:pb-1">
              <Icon
                className="size-4 shrink-0 text-muted-foreground group-data-[state=checked]:text-current"
                aria-hidden="true"
              />
              <span className="flex-1">{label}</span>
              <span
                aria-hidden="true"
                className="grid size-4 shrink-0 place-items-center rounded-full border border-input group-data-[state=checked]:border-primary group-data-[state=checked]:bg-primary group-data-[state=checked]:text-primary-foreground"
              >
                <RadioGroup.Indicator>
                  <Check className="size-3" />
                </RadioGroup.Indicator>
              </span>
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </section>
  );
}

export default function MyProfile({ user }: { user: User }) {
  const [tab, setTab] = useState("general");
  const client = useQueryClient();
  const profileOptions = profileQuery(user.id);
  const query = useQuery(profileOptions);
  const profile = query.data;
  const { firstName, lastName, email } = profile ?? user;

  return (
    <div className="@container mx-auto grid min-w-0 max-w-[54rem] grid-cols-[minmax(0,1fr)] gap-3 lg:gap-5">
      <WorkflowHeader
        title="My Profile"
        description="Manage your account settings."
      />
      <section
        aria-label="Account summary"
        className="dash-panel flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-6 lg:py-5"
      >
        <span
          aria-hidden="true"
          className="grid size-12 shrink-0 place-items-center rounded-full bg-accent font-heading text-base font-bold text-accent-foreground sm:size-14 sm:text-lg"
        >
          {(firstName.charAt(0) + lastName.charAt(0)).toUpperCase()}
        </span>
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] justify-items-start gap-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-heading text-lg leading-6 font-semibold wrap-anywhere">
              {firstName} {lastName}
            </p>
            {profile && <AccountStatus row={profile} />}
          </div>
          <p className="text-sm wrap-anywhere text-muted-foreground">{email}</p>
        </div>
      </section>
      <Tabs.Root
        value={tab}
        onValueChange={setTab}
        className="grid min-w-0 gap-4"
      >
        <ScrollableTabs>
          <Tabs.List
            aria-label="Profile settings"
            className="scrollable-tab-bar gap-1 border-b @max-[30rem]:[&>[role=tab]]:flex-1"
          >
            {profileTabs.map(({ value, label, icon: Icon }) => (
              <Tabs.Trigger
                key={value}
                value={value}
                className="flex min-h-9 min-w-max cursor-pointer items-center justify-center gap-2 rounded-t-sm border-b-2 border-transparent px-1.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=active]:border-primary data-[state=active]:bg-accent data-[state=active]:text-accent-foreground lg:min-h-11 lg:text-sm @min-[30rem]:px-4"
              >
                <Icon
                  className="hidden size-4 shrink-0 @min-[30rem]:block"
                  aria-hidden="true"
                />
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </ScrollableTabs>
        <Tabs.Content
          value="general"
          forceMount
          hidden={tab !== "general"}
          className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {query.isError ? (
            <ErrorState
              message={errorMessage(query.error)}
              retry={() => void query.refetch()}
            />
          ) : !profile ? (
            <Skeleton className="h-52" aria-label="Loading profile" />
          ) : (
            <GeneralSettings
              key={profile.id}
              profile={profile}
              onSaved={(name) => {
                client.setQueryData<Profile>(
                  profileOptions.queryKey,
                  (previous) => previous && { ...previous, ...name },
                );
                client.setQueryData<User | null>(
                  sessionKey,
                  (previous) => previous && { ...previous, ...name },
                );
                void client.invalidateQueries({
                  queryKey: ["users"],
                  predicate: (entry) => entry.queryKey[1] !== "me",
                });
              }}
            />
          )}
        </Tabs.Content>
        <Tabs.Content
          value="security"
          hidden={tab !== "security"}
          className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <SecuritySettings />
        </Tabs.Content>
        <Tabs.Content
          value="preferences"
          hidden={tab !== "preferences"}
          className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PreferenceSettings />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
