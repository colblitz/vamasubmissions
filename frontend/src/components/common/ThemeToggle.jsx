import useTheme from "../../hooks/useTheme";
import { SunIcon, MoonIcon } from "./icons";

const MODES = [
  { id: "light", label: "Light", Icon: SunIcon },
  { id: "dark", label: "Dark", Icon: MoonIcon },
];

/**
 * Light or dark (until one is chosen the page follows the OS). "cycle" is one icon button that shows the
 * theme a click switches to (header); "segmented" shows both (the mobile menu).
 */
export default function ThemeToggle({ variant = "cycle", className = "" }) {
  const [dark, setTheme] = useTheme();

  if (variant === "segmented") {
    return (
      <div
        role="radiogroup"
        aria-label="Theme"
        className={`inline-flex rounded-lg overflow-hidden ring-1 ring-gray-600 ${className}`}
      >
        {MODES.map((m) => {
          const { id, label } = m;
          const ModeIcon = m.Icon;
          const checked = (id === "dark") === dark;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => setTheme(id)}
              className={`inline-flex items-center gap-1.5 px-4 min-h-[44px] text-sm ${
                checked
                  ? "bg-gray-600 text-white"
                  : "text-gray-300 hover:bg-gray-700"
              }`}
            >
              <ModeIcon className="w-4 h-4" />
              {label}
            </button>
          );
        })}
      </div>
    );
  }

  const NextIcon = dark ? SunIcon : MoonIcon;
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-gray-300 hover:text-white hover:bg-gray-700 transition-colors ${className}`}
    >
      <NextIcon />
    </button>
  );
}
