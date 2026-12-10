import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle, CircleAlert, Eye, EyeOff, LoaderCircle, LockKeyhole, Monitor, Moon, Sun } from "lucide-react";
import { RadioGroup, Tabs } from "radix-ui";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { AccountStatus, RoleBadges } from "@/pages/admin-directory";
import { api, errorMessage } from "@/services/api";
import { shortDate } from "@/services/dashboard";
import { sessionKey, type User } from "@/services/session";
import { ChangePasswordForm } from "@/shared/change-password-form";
import { ErrorState } from "@/shared/feedback";
import { WorkflowHeader } from "@/shared/workflow-ui";
import { usePreferences } from "@/store/preferences";

interface Profile extends Pick<User, "id" | "firstName" | "lastName" | "email" | "roles"> {
  department: { name: string; manager: Pick<User, "firstName" | "lastName"> | null } | null;
  isActive: boolean;
  createdAt: string;
}

const personalSchema = z.object({
  firstName: z.string().trim().min(2, "Enter at least two characters for your first name.").max(100),
  lastName: z.string().trim().min(2, "Enter at least two characters for your last name.").max(100),
});
type PersonalInfo = z.infer<typeof personalSchema>;

function ProfileInput({ label, error, readOnly, ...input }: ComponentProps<typeof Input> & {
  label: string; error?: string;
}) {
  const id = useId();
  return <div className="grid min-w-0 gap-1.5" data-invalid={Boolean(error) || undefined}>
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <Label htmlFor={id}>{label}</Label>
      {readOnly && <ReadOnly />}
    </div>
    <Input {...input} id={id} readOnly={readOnly} aria-invalid={Boolean(error)}
      aria-describedby={error ? id + "-error" : undefined}
      className={cn("h-9", readOnly && "bg-muted text-muted-foreground dark:bg-muted")} />
    {error && <p id={id + "-error"} className="text-xs text-destructive">{error}</p>}
  </div>;
}

function ReadOnly() {
  return <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
    <LockKeyhole className="size-3" aria-hidden="true" />Read-only
  </span>;
}

function SettingsError({ message }: { message?: string }) {
  if (!message) return null;
  return <Alert variant="destructive">
    <CircleAlert aria-hidden="true" />
    <AlertDescription>{message}</AlertDescription>
  </Alert>;
}

function ProfileSectionHeader({ id, title, description, children }: { id: string; title: string; description: string; children?: ReactNode }) {
  return <header className="flex items-start justify-between gap-3 border-b px-4 py-3.5 sm:px-5">
    <div className="grid min-w-0 gap-1">
      <h2 id={id} className="dash-title">{title}</h2>
      <p className="text-xs leading-4 text-muted-foreground">{description}</p>
    </div>
    {children}
  </header>;
}

function AccountDetail({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <div className={cn("grid min-w-0 content-start gap-1 bg-card px-4 py-3.5 sm:px-5", wide && "sm:col-span-2")}>
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="text-sm wrap-anywhere">{children}</dd>
  </div>;
}

function GeneralSettings({ profile, onSaved }: { profile: Profile; onSaved: (name: PersonalInfo) => void }) {
  const form = useForm<PersonalInfo>({
    resolver: zodResolver(personalSchema),
    defaultValues: { firstName: profile.firstName, lastName: profile.lastName },
  });
  const { errors, isDirty, isSubmitting } = form.formState;
  const manager = profile.department?.manager;

  return <form noValidate aria-labelledby="profile-personal-info" className="grid gap-4" onSubmit={form.handleSubmit(async (name) => {
      try {
        const { data } = await api<PersonalInfo>("/users/me", { method: "PUT", body: name });
        form.reset(data);
        onSaved(data);
        toast.success("Profile updated");
      } catch (error) {
        form.setError("root", { message: errorMessage(error) });
      }
  })}>
    <SettingsError message={errors.root?.message} />
    <section aria-labelledby="profile-personal-info" className="dash-panel">
      <ProfileSectionHeader id="profile-personal-info" title="Personal Information" description="Update the name shown in AssetFlow." />
      <fieldset disabled={isSubmitting} className="grid min-w-0 max-w-xl gap-4 p-4 sm:grid-cols-2 sm:p-5">
        <ProfileInput {...form.register("firstName")} label="First name" autoComplete="given-name" required error={errors.firstName?.message} />
        <ProfileInput {...form.register("lastName")} label="Last name" autoComplete="family-name" required error={errors.lastName?.message} />
        <div className="min-w-0 sm:col-span-2">
          <ProfileInput label="Email address" autoComplete="email" type="email" value={profile.email} readOnly />
        </div>
      </fieldset>
    </section>
    <section aria-labelledby="profile-org-info" className="dash-panel overflow-hidden">
      <ProfileSectionHeader id="profile-org-info" title="Organization Information" description="Managed by your administrator.">
        <ReadOnly />
      </ProfileSectionHeader>
      <dl className="grid gap-px bg-border sm:grid-cols-2">
        <AccountDetail label="Department">{profile.department?.name ?? "Unallocated"}</AccountDetail>
        <AccountDetail label="Reporting manager">{manager ? `${manager.firstName} ${manager.lastName}` : "Unassigned"}</AccountDetail>
        <AccountDetail label="Assigned roles"><RoleBadges roles={profile.roles} /></AccountDetail>
        <AccountDetail label="Account status"><AccountStatus row={profile} /></AccountDetail>
        <AccountDetail label="Member since" wide><time dateTime={profile.createdAt}>{shortDate(profile.createdAt)}</time></AccountDetail>
      </dl>
    </section>
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button type="button" variant="outline" disabled={!isDirty || isSubmitting} onClick={() => form.reset()}>Cancel</Button>
      <Button type="submit" disabled={!isDirty || isSubmitting}>
        {isSubmitting && <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? "Saving…" : "Save Changes"}
      </Button>
    </div>
  </form>;
}

function SecuritySettings() {
  return <section aria-labelledby="profile-security" className="dash-panel">
    <ProfileSectionHeader id="profile-security" title="Change Password" description="Use a unique password for your AssetFlow account." />
    <div className="p-4 sm:p-5"><ChangePasswordForm headingId="profile-security" /></div>
  </section>;
}

const themes = [{ value: "light", label: "Light", icon: Sun }, { value: "dark", label: "Dark", icon: Moon }, { value: "system", label: "System", icon: Monitor }] as const;

function PreferenceSettings() {
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);

  return <section aria-labelledby="profile-appearance" className="dash-panel">
    <ProfileSectionHeader id="profile-appearance" title="Appearance" description="Choose how AssetFlow looks in this browser." />
    <RadioGroup.Root aria-labelledby="profile-appearance" value={theme} className="grid gap-3 p-4 sm:grid-cols-3 sm:p-5"
      onValueChange={(value) => {
        const selected = themes.find((option) => option.value === value);
        if (selected) setTheme(selected.value);
      }}>
      {themes.map(({ value, label, icon: Icon }) => (
        <RadioGroup.Item key={value} value={value} className="group flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=checked]:border-primary/60 data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground">
          <Icon className="size-4 shrink-0 text-muted-foreground group-data-[state=checked]:text-current" aria-hidden="true" />
          <span className="flex-1">{label}</span>
          <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center rounded-full border border-input group-data-[state=checked]:border-primary">
            <RadioGroup.Indicator className="size-2 rounded-full bg-primary" />
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  </section>;
}

export default function MyProfile({ user }: { user: User }) {
  const [tab, setTab] = useState("general");
  const client = useQueryClient();
  const profileKey = ["users", "me", user.id] as const;
  const query = useQuery({
    queryKey: profileKey,
    queryFn: ({ signal }) => api<Profile>("/users/me", { signal }).then(({ data }) => data),
  });
  const profile = query.data;
  const { firstName, lastName, email, roles } = profile ?? user;
  const department = (profile ? profile.department?.name : user.departmentName) ?? "Unallocated";

  return <div className="mx-auto grid min-w-0 max-w-3xl gap-5">
    <WorkflowHeader title="My Profile" description="Manage your personal information, account security, and preferences." />
    <section aria-label="Account Summary" className="dash-panel flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4">
      <div className="flex min-w-0 flex-[1_1_15rem] items-center gap-3">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full border bg-muted text-sm font-semibold text-primary">
          {(firstName.charAt(0) + lastName.charAt(0)).toUpperCase()}
        </span>
        <div className="grid min-w-0 gap-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <p className="text-sm font-semibold wrap-anywhere">{firstName} {lastName}</p>
            <p className="dash-mono wrap-anywhere">{email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs wrap-anywhere text-muted-foreground">{department}</p>
            <RoleBadges roles={roles} />
          </div>
        </div>
      </div>
      {profile && <AccountStatus row={profile} />}
    </section>
    <Tabs.Root value={tab} onValueChange={setTab} className="grid min-w-0 gap-4">
      <Tabs.List aria-label="Profile settings" className="flex flex-wrap gap-x-4 gap-y-1 border-b">
        {[["general", "General"], ["security", "Security"], ["preferences", "Preferences"]].map(([value, label]) =>
          <Tabs.Trigger key={value} value={value} className="min-h-9 rounded-t-sm border-b-2 border-transparent px-1 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=active]:border-primary data-[state=active]:text-primary pointer-coarse:min-h-11">
            {label}
          </Tabs.Trigger>)}
      </Tabs.List>
      <Tabs.Content value="general" forceMount hidden={tab !== "general"} className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {query.isError ? <ErrorState message={errorMessage(query.error)} retry={() => void query.refetch()} />
          : !profile ? <Skeleton className="h-52" aria-label="Loading profile" />
          : <GeneralSettings key={profile.id} profile={profile} onSaved={(name) => {
            client.setQueryData<Profile>(profileKey, (previous) => previous && { ...previous, ...name });
            client.setQueryData<User | null>(sessionKey, (previous) => previous && { ...previous, ...name });
            void client.invalidateQueries({ queryKey: ["users"], predicate: (entry) => entry.queryKey[1] !== "me" });
          }} />}
      </Tabs.Content>
      <Tabs.Content value="security" hidden={tab !== "security"} className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"><SecuritySettings /></Tabs.Content>
      <Tabs.Content value="preferences" hidden={tab !== "preferences"} className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"><PreferenceSettings /></Tabs.Content>
    </Tabs.Root>
  </div>;
}
