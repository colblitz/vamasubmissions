import { CloseIcon } from "../common/icons";

const TONES = {
  error:
    "bg-red-50 border-red-200 text-red-800 dark:bg-red-950 dark:border-red-800 dark:text-red-200",
  success:
    "bg-green-50 border-green-200 text-green-800 dark:bg-green-950 dark:border-green-800 dark:text-green-200",
  warning:
    "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950 dark:border-amber-800 dark:text-amber-100",
  info: "bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-200",
};

/** A message box. Errors and warnings are announced to screen readers at once, the rest politely. */
export default function Alert({
  tone = "info",
  onDismiss,
  action,
  className = "",
  children,
}) {
  if (!children) return null;
  return (
    <div
      role={tone === "error" || tone === "warning" ? "alert" : "status"}
      className={`flex items-start gap-3 border rounded-lg px-4 py-3 ${TONES[tone]} ${className}`}
    >
      <div className="flex-1 min-w-0">{children}</div>
      {action}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="shrink-0 -m-2 p-2 rounded opacity-70 hover:opacity-100"
        >
          <CloseIcon className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
