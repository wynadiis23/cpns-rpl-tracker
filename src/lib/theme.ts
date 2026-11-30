export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "cpns_rpl_theme_v1";

/** Reads persisted theme mode, defaulting to light per DESIGN.md. */
export function getInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return "light";
}

/** Applies theme attribute on the document root and persists preference. */
export function applyTheme(theme: ThemeMode): void {
  document.documentElement.setAttribute("data-theme", theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", theme === "dark" ? "#111318" : "#f7f8fa");
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write errors
  }
}
