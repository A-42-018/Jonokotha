/** Dark mode (F7.10, masterplan 7.2). A device-local choice: follow the phone, always light, or always dark. */
export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_KEY = "jonokotha:theme:v1";
export const DEFAULT_THEME: Theme = "system";
export const cleanTheme = (v: unknown): Theme => ((THEMES as readonly unknown[]).includes(v) ? (v as Theme) : DEFAULT_THEME);

/** The theme to draw: "system" follows the OS setting. */
export function resolveTheme(pref: Theme, systemDark: boolean): "light" | "dark" {
  return pref === "dark" || (pref === "system" && systemDark) ? "dark" : "light";
}

/**
 * A tiny script for the page <head>, run before the first paint, that puts `data-theme="dark"` on <html> when the saved choice (or the phone, for "follow the phone")
 * says dark. Without it the page is drawn light first and turns dark only once the app's JavaScript has loaded, a visible flash on every refresh.
 * It follows `resolveTheme` above: only a saved "light" stays light; "dark" is dark; "system", nothing saved or anything damaged follows the phone.
 * The theme runtime (components/ui/themeRuntime.ts) still keeps the attribute in step afterwards.
 */
export const THEME_BOOT_SCRIPT = `(function(){var p="system";try{var r=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(r!==null)p=JSON.parse(r)}catch(e){}try{if(p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.dataset.theme="dark"}catch(e){}})()`;
