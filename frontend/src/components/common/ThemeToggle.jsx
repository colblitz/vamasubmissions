import useTheme from "../../hooks/useTheme";
import { SunIcon, MoonIcon, MonitorIcon } from "./icons";

const MODES = [
  { id: "light", label: "Light", Icon: SunIcon },
  { id: "dark", label: "Dark", Icon: MoonIcon },
  { id: "system", label: "System", Icon: MonitorIcon },
];

/**
 * Light / dark / follow the system. "cycle" is one icon button (header); "segmented" shows all three
 * (the mobile menu).
 */
export default function ThemeToggle({ variant = "cycle", className = "" }) {
  const [theme, setTheme] = useTheme();
  const current = MODES.find((m) => m.id === theme) || MODES[2];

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
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={theme === id}
              onClick={() => setTheme(id)}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] text-sm ${
                theme === id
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

  const CurrentIcon = current.Icon;
  const next = MODES[(MODES.indexOf(current) + 1) % MODES.length];
  return (
    <button
      type="button"
      onClick={() => setTheme(next.id)}
      aria-label={`Theme: ${current.label}. Switch to ${next.label}`}
      title={`Theme: ${current.label} (click for ${next.label})`}
      className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-gray-300 hover:text-white hover:bg-gray-700 transition-colors ${className}`}
    >
      <CurrentIcon />
    </button>
  );
}
