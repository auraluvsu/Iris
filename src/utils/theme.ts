import { load, save } from "./storage";

export type Theme = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

const THEME_KEY = "theme";
const THEMES: Theme[] = ["dark", "light", "system"];

export function loadTheme(): Theme {
  const t = load<unknown>(THEME_KEY, "dark");
  return THEMES.includes(t as Theme) ? (t as Theme) : "dark";
}

export function resolveTheme(theme: Theme, systemPrefersLight: boolean): ResolvedTheme {
  if (theme === "system") return systemPrefersLight ? "light" : "dark";
  return theme;
}

function systemPrefersLight(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: light)").matches
  );
}

/** Sets data-theme on <html>. Returns the theme that was applied. */
export function applyTheme(theme: Theme): ResolvedTheme {
  const resolved = resolveTheme(theme, systemPrefersLight());
  document.documentElement.dataset.theme = resolved;
  return resolved;
}

/** Persists and applies a theme choice. */
export function setTheme(theme: Theme): void {
  save(THEME_KEY, theme);
  applyTheme(theme);
}

/** Applies the saved theme and keeps "system" in sync with the OS setting. */
export function initTheme(): void {
  applyTheme(loadTheme());
  if (typeof window.matchMedia !== "function") return;
  window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
    if (loadTheme() === "system") applyTheme("system");
  });
}
