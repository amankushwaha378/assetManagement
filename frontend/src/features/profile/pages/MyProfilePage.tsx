import { Monitor, ShieldCheck, UserRound } from "lucide-react";
import { Tabs } from "radix-ui";
import { useState } from "react";
import { ErrorState } from "@/components/common/feedback";
import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountStatus } from "@/shared/account-display";
import type { User } from "@/features/auth";
import { errorMessage } from "@/lib/api";
import { WorkflowHeader } from "@/shared/workflow-ui";
import { GeneralSettings } from "../components/GeneralSettings";
import { PreferenceSettings } from "../components/PreferenceSettings";
import { SecuritySettings } from "../components/SecuritySettings";
import { useProfile } from "../hooks/useProfile";

const profileTabs = [
  { value: "general", label: "General", icon: UserRound },
  { value: "security", label: "Security", icon: ShieldCheck },
  { value: "preferences", label: "Preferences", icon: Monitor },
] as const;

export default function MyProfilePage({ user }: { user: User }) {
  const [tab, setTab] = useState("general");
  const query = useProfile(user.id);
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
            <GeneralSettings key={profile.id} profile={profile} />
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
