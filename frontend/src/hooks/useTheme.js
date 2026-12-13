import { useSyncExternalStore } from "react";
import { subscribeTheme, setTheme } from "../utils/theme";

const isDark = () => document.documentElement.classList.contains("dark");

/** [dark, setTheme]: whether the page is dark right now (also when it follows the OS), and the setter. */
export default function useTheme() {
  const dark = useSyncExternalStore(subscribeTheme, isDark, () => false);
  return [dark, setTheme];
}
