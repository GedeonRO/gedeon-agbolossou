// The two display settings of the admin: its theme and whether the sidebar is
// reduced to icons. They live on the <html> element (so the stylesheet can act
// on them before React runs) and are remembered in the browser. Only admin
// pages write them: a visitor of the public site never gets either.

export const THEME_KEY = "admin:theme";
export const NAV_KEY = "admin:nav";

export type Theme = "dark" | "light";
export type NavState = "open" | "collapsed";

export const parseTheme = (value: string | null | undefined): Theme => (value === "light" ? "light" : "dark");
export const parseNav = (value: string | null | undefined): NavState => (value === "collapsed" ? "collapsed" : "open");

const CHANGED = "admin:prefs";

export function subscribePrefs(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

export const currentTheme = (): Theme => parseTheme(document.documentElement.dataset.theme);
export const currentNav = (): NavState => parseNav(document.documentElement.dataset.nav);

function apply(attribute: "theme" | "nav", key: string, value: string) {
  document.documentElement.dataset[attribute] = value;
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage refused (private browsing): the setting holds until the page is left.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export const setTheme = (theme: Theme) => apply("theme", THEME_KEY, theme);
export const setNav = (nav: NavState) => apply("nav", NAV_KEY, nav);
