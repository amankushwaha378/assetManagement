import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { usePreferences } from "@/store/preferences";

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
  const systemDark = useSyncExternalStore(subscribeToSystemTheme, getSystemDark);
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
  const dark = useDarkTheme();
  const setTheme = usePreferences((state) => state.setTheme);
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return <Button type="button" variant="ghost" size="icon" aria-label={label} title={label}
    onClick={() => setTheme(dark ? "light" : "dark")}>
    {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
  </Button>;
}
