import { useSyncExternalStore } from "react";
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

export function useDarkTheme() {
  const theme = usePreferences((state) => state.theme);
  const systemDark = useSyncExternalStore(
    subscribeToSystemTheme,
    getSystemDark,
  );
  return theme === "dark" || (theme === "system" && systemDark);
}
