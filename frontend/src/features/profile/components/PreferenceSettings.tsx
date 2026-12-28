import { Check } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/utils";
import { themeOptions } from "@/shared/theme";
import { usePreferences } from "@/store/preferences";
import { ProfileSectionHeader } from "./ProfileSectionHeader";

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

export function PreferenceSettings() {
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
