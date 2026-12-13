const DATE = { year: "numeric", month: "short", day: "numeric" };
const DATE_TIME = { ...DATE, hour: "numeric", minute: "2-digit" };

/** "Jun 16, 2026" in the reader's language. */
export function formatDate(value) {
  return value ? new Date(value).toLocaleDateString(undefined, DATE) : "";
}

/** "Jun 16, 2026, 3:04 PM". */
export function formatDateTime(value) {
  return value ? new Date(value).toLocaleString(undefined, DATE_TIME) : "";
}
