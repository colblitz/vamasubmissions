import { useSyncExternalStore } from "react";
import { getTheme, setTheme, subscribeTheme } from "../utils/theme";

/** [theme, setTheme]: "light" | "dark" | "system". */
export default function useTheme() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "system");
  return [theme, setTheme];
}
