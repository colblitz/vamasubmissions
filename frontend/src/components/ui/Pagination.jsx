import { ChevronIcon } from "../common/icons";

function pageWindow(current, totalPages) {
  const pages = [];
  const start = Math.max(1, current - 3);
  const end = Math.min(totalPages, current + 3);
  if (start > 1) {
    pages.push(1);
    if (start > 2) pages.push("…");
  }
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages) {
    if (end < totalPages - 1) pages.push("…");
    pages.push(totalPages);
  }
  return pages;
}

const BTN =
  "min-w-[44px] min-h-[44px] px-3 rounded-lg flex items-center justify-center bg-white dark:bg-gray-800 ring-1 ring-gray-200 dark:ring-gray-700 text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed";

/** Previous / page numbers / next; on narrow screens "Page 3 of 12". */
export default function Pagination({ page, totalPages, onPage }) {
  return (
    <nav
      className="flex justify-center items-center gap-1.5 mt-8"
      aria-label="Pages"
    >
      <button
        type="button"
        className={BTN}
        onClick={() => onPage(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronIcon dir="left" />
      </button>
      <span className="sm:hidden px-3 text-sm text-gray-700 dark:text-gray-300">
        Page {page} of {totalPages}
      </span>
      <div className="hidden sm:flex items-center gap-1.5">
        {pageWindow(page, totalPages).map((p, i) =>
          p === "…" ? (
            <span
              key={`gap-${i}`}
              className="px-2 text-gray-600 dark:text-gray-400"
            >
              …
            </span>
          ) : (
            <button
              type="button"
              key={p}
              onClick={() => onPage(p)}
              aria-label={`Page ${p}`}
              aria-current={p === page ? "page" : undefined}
              className={
                p === page
                  ? "min-w-[44px] min-h-[44px] px-3 rounded-lg bg-blue-600 text-white font-medium"
                  : BTN
              }
            >
              {p}
            </button>
          ),
        )}
      </div>
      <button
        type="button"
        className={BTN}
        onClick={() => onPage(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <ChevronIcon dir="right" />
      </button>
    </nav>
  );
}
