import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePreferences } from "@/store/preferences";

export const themeOptions = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

const systemThemeQuery = "(prefers-color-scheme: dark)";

function subscribeToSystemTheme(change: () => void) {
  const preference = window.matchMedia(systemThemeQuery);
  preference.addEventListener("change", change);
  return () => preference.removeEventListener("change", change);
}

function getSystemDark() {
  return window.matchMedia(systemThemeQuery).matches;
}

function useDarkTheme() {
  const theme = usePreferences((state) => state.theme);
  const systemDark = useSyncExternalStore(
    subscribeToSystemTheme,
    getSystemDark,
  );
  return theme === "dark" || (theme === "system" && systemDark);
}

export function ThemeSync() {
  const dark = useDarkTheme();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }, [dark]);
  return null;
}

export function ThemeToggle() {
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);
  const Icon = (
    themeOptions.find(({ value }) => value === theme) ?? themeOptions[2]
  ).icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Change theme"
          title="Change theme"
        >
          <Icon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Theme">
        <DropdownMenuRadioGroup value={theme}>
          {themeOptions.map(({ value, label, icon: OptionIcon }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              onSelect={() => setTheme(value)}
            >
              <OptionIcon aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
