// Light is the default. Dark mode is switched on with localStorage "theme" = "dark"
// (or ?theme=dark / ?theme=light once); there is no toggle in the UI yet.
const KEY = "theme";

export function getTheme() {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function setTheme(theme) {
  try {
    localStorage.setItem(KEY, theme === "dark" ? "dark" : "light");
  } catch {
    // storage unavailable: keep the choice for this page only
  }
  document.documentElement.classList.toggle("dark", theme === "dark");
}

export function initTheme() {
  const wanted = new URLSearchParams(window.location.search).get("theme");
  if (wanted === "dark" || wanted === "light") setTheme(wanted);
  else document.documentElement.classList.toggle("dark", getTheme() === "dark");
}
