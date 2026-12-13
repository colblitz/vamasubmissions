import PostCard from "./PostCard";
import Pagination from "../ui/Pagination";
import Alert from "../ui/Alert";
import Card from "../ui/Card";
import Button from "../ui/Button";
import { Select } from "../ui/fields";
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
  onRetry,
  onClear,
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
        <Alert
          tone="error"
          className="mb-4"
          action={
            <Button variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-gray-700 dark:text-gray-300" aria-live="polite">
          {loaded && (
            <>
              <span className="font-semibold">{total.toLocaleString()}</span>{" "}
              post{total !== 1 ? "s" : ""}
              {loading && (
                <span className="text-sm text-gray-600 dark:text-gray-400 ml-2">
                  updating…
                </span>
              )}
              {aliasText && (
                <span className="text-sm text-gray-600 dark:text-gray-400 ml-2">
                  (searching for {aliasText})
                </span>
              )}
            </>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          Sort
          <Select
            value={sort}
            onChange={(e) => onSort(e.target.value)}
            className="w-auto text-sm"
          >
            <option value="date-desc">Newest first</option>
            <option value="date-asc">Oldest first</option>
          </Select>
        </label>
      </div>

      {!loaded && !error ? (
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : loaded && results.length === 0 ? (
        <Card className="text-center py-16">
          <h2 className="text-sm font-medium text-gray-900 dark:text-gray-100">
            No posts match
          </h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Try removing a filter or searching for something shorter.
          </p>
          {onClear && (
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={onClear}
            >
              Clear search
            </Button>
          )}
        </Card>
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
