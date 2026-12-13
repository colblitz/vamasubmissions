import PostCard from "./PostCard";
import { ChevronIcon } from "../common/icons";
import { PAGE_SIZE } from "../../utils/searchQuery";

function SkeletonCard() {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden ring-1 ring-gray-200 dark:ring-gray-700 flex flex-row min-[480px]:flex-col animate-pulse">
      <div className="w-32 min-[480px]:w-full aspect-square bg-gray-200 dark:bg-gray-700 shrink-0" />
      <div className="p-3 flex-1 space-y-2">
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
        <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded w-full" />
      </div>
    </div>
  );
}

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

function Pagination({ page, totalPages, onPage }) {
  const btn =
    "min-w-[44px] min-h-[44px] px-3 rounded-lg flex items-center justify-center bg-white dark:bg-gray-800 ring-1 ring-gray-200 dark:ring-gray-700 text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed";
  return (
    <nav
      className="flex justify-center items-center gap-1.5 mt-8"
      aria-label="Pages"
    >
      <button
        className={btn}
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
            <span key={`gap-${i}`} className="px-2 text-gray-500">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPage(p)}
              aria-label={`Page ${p}`}
              aria-current={p === page ? "page" : undefined}
              className={
                p === page
                  ? "min-w-[44px] min-h-[44px] px-3 rounded-lg bg-blue-600 text-white font-medium"
                  : btn
              }
            >
              {p}
            </button>
          ),
        )}
      </div>
      <button
        className={btn}
        onClick={() => onPage(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <ChevronIcon dir="right" />
      </button>
    </nav>
  );
}

/**
 * The results of a search: header (count, sort), grid of cards, pagination.
 * While a new search loads, the old cards stay visible but dimmed.
 */
export default function SearchResults({
  results,
  total,
  loading,
  loaded,
  error,
  page,
  sort,
  onPage,
  onSort,
  onFilter,
  hrefFor,
  resolvedAliases = {},
  resultsRef,
}) {
  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
  const aliasText = Object.values(resolvedAliases)
    .flatMap((group) => Object.values(group || {}))
    .map((v) => `"${v}"`)
    .join(", ");

  return (
    <section ref={resultsRef} aria-busy={loading} className="scroll-mt-4">
      {error && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded mb-4"
        >
          {error}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-gray-700 dark:text-gray-300" aria-live="polite">
          {loaded && (
            <>
              <span className="font-semibold">{total.toLocaleString()}</span>{" "}
              post{total !== 1 ? "s" : ""}
              {aliasText && (
                <span className="text-sm text-gray-500 dark:text-gray-400 ml-2">
                  (searching for {aliasText})
                </span>
              )}
            </>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          Sort
          <select
            value={sort}
            onChange={(e) => onSort(e.target.value)}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 min-h-[44px]"
          >
            <option value="date-desc">Newest first</option>
            <option value="date-asc">Oldest first</option>
          </select>
        </label>
      </div>

      {!loaded && !error ? (
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : loaded && results.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700">
          <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">
            No posts match
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Try removing a filter or searching for something shorter.
          </p>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 transition-opacity ${
            loading ? "opacity-50 pointer-events-none" : ""
          }`}
        >
          {results.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              href={hrefFor(post)}
              onFilter={onFilter}
            />
          ))}
        </div>
      )}

      {total > PAGE_SIZE && (
        <Pagination page={page} totalPages={totalPages} onPage={onPage} />
      )}
    </section>
  );
}
