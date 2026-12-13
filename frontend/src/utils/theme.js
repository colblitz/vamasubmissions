// The theme is "light", "dark" or "system" (follow the OS). It is kept in localStorage "theme" ("system" = no
// entry); ?theme=dark / ?theme=light is applied once. index.html sets the class before the first paint.
const KEY = "theme";
const listeners = new Set();
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

export function getTheme() {
  try {
    const v = localStorage.getItem(KEY);
    return v === "dark" || v === "light" ? v : "system";
  } catch {
    return "system";
  }
}

function isDark(theme) {
  return theme === "dark" || (theme === "system" && media().matches);
}

function apply() {
  document.documentElement.classList.toggle("dark", isDark(getTheme()));
  listeners.forEach((l) => l());
}

export function setTheme(theme) {
  try {
    if (theme === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme === "dark" ? "dark" : "light");
  } catch {
    // storage unavailable: the choice only lasts for this page
  }
  apply();
}

export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function initTheme() {
  const wanted = new URLSearchParams(window.location.search).get("theme");
  if (wanted === "dark" || wanted === "light") setTheme(wanted);
  else apply();
  media().addEventListener("change", () => {
    if (getTheme() === "system") apply();
  });
}
