import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api";
import SearchBar, { ActiveFilters } from "../components/search/SearchBar";
import FilterPanel from "../components/search/FilterPanel";
import SearchResults from "../components/search/SearchResults";
import BrowseTab from "../components/search/BrowseTab";
import {
  parseSearch,
  toQueryString,
  toApiParams,
  hasAnyFilter,
} from "../utils/searchQuery";

const NO_FILTERS = {
  query: "",
  characters: [],
  series: [],
  tags: [],
  excludeCharacters: [],
  excludeSeries: [],
  excludeTags: [],
  noCharacters: false,
  noSeries: false,
  noTags: false,
  reviewed: "",
  dateFrom: "",
  dateTo: "",
  page: 1,
};

export default function SearchPage() {
  const [sp, setSp] = useSearchParams();
  const params = useMemo(() => parseSearch(sp), [sp]);
  const searchKey = toQueryString(params, { withView: false });

  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [resolvedAliases, setResolvedAliases] = useState({});
  const [postStats, setPostStats] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const resultsRef = useRef(null);
  const scrollOnLoad = useRef(false);

  // Change some of the search; a new search starts on page 1 unless a page is given
  const update = useCallback(
    (patch, { replace = false } = {}) => {
      const next = { ...params, ...patch };
      if (!("page" in patch)) next.page = 1;
      setSp(toQueryString(next), { replace });
    },
    [params, setSp],
  );

  useEffect(() => {
    api
      .get("/api/posts/post-stats")
      .then((r) => setPostStats(r.data))
      .catch((err) => console.error("Error fetching post stats:", err));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .get("/api/posts/search", {
        params: toApiParams(parseSearch(new URLSearchParams(searchKey))),
        signal: controller.signal,
      })
      .then((response) => {
        setResults(response.data.posts || []);
        setTotal(response.data.total || 0);
        setResolvedAliases(response.data.resolved_aliases || {});
        setLoaded(true);
        setLoading(false);
        if (scrollOnLoad.current) {
          scrollOnLoad.current = false;
          resultsRef.current?.scrollIntoView({ block: "start" });
        }
      })
      .catch((err) => {
        if (err.name === "CanceledError") return;
        setError(err.response?.data?.detail || "Search failed");
        setLoading(false);
      });
    return () => controller.abort();
  }, [searchKey]);

  const addFilter = (kind, value) => {
    const list = params[kind];
    if (!list.includes(value)) {
      scrollOnLoad.current = false;
      update({ [kind]: [...list, value], view: "search" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // A name picked in the Browse tab starts a fresh search for it
  const selectBrowseItem = (fieldType, name) => {
    const fresh = { ...NO_FILTERS, view: "search" };
    if (fieldType === "characters") fresh.characters = [name];
    else if (fieldType === "series") fresh.series = [name];
    else if (fieldType === "tags") fresh.tags = [name];
    else if (fieldType === "no_characters") fresh.noCharacters = true;
    else if (fieldType === "no_series") fresh.noSeries = true;
    else if (fieldType === "no_tags") fresh.noTags = true;
    else if (fieldType === "months") {
      const [year, month] = name.split("-").map(Number);
      const last = new Date(year, month, 0).getDate();
      const mm = String(month).padStart(2, "0");
      fresh.dateFrom = `${year}-${mm}-01`;
      fresh.dateTo = `${year}-${mm}-${String(last).padStart(2, "0")}`;
    } else if (fieldType === "days") {
      fresh.dateFrom = name;
      fresh.dateTo = name;
    }
    update(fresh);
  };

  const changePage = (page) => {
    scrollOnLoad.current = true;
    update({ page });
  };

  const hrefFor = (post) =>
    `/post/${post.id}?from=${encodeURIComponent(searchKey)}`;

  const browsing = params.view === "browse";
  const tab = (active) =>
    `px-5 py-3 font-medium min-h-[44px] border-b-2 transition-colors ${
      active
        ? "text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400"
        : "text-gray-600 dark:text-gray-400 border-transparent hover:text-gray-900 dark:hover:text-gray-100"
    }`;

  return (
    <div>
      <div className="flex items-end justify-between gap-4 border-b border-gray-200 dark:border-gray-700 mb-4">
        <div className="flex" role="tablist">
          <button
            role="tab"
            aria-selected={!browsing}
            className={tab(!browsing)}
            onClick={() => update({ view: "search" }, { replace: false })}
          >
            Search
          </button>
          <button
            role="tab"
            aria-selected={browsing}
            className={tab(browsing)}
            onClick={() => update({ view: "browse" })}
          >
            Browse
          </button>
        </div>
        {postStats?.latest_date && (
          <div className="hidden sm:block pb-3 text-sm text-gray-500 dark:text-gray-400">
            {postStats.total_count?.toLocaleString()} posts · latest{" "}
            {new Date(postStats.latest_date).toLocaleDateString()}
          </div>
        )}
      </div>

      {browsing ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700 p-4 mb-6">
          <BrowseTab onSelectItem={selectBrowseItem} />
        </div>
      ) : (
        <>
          <SearchBar
            params={params}
            onChange={update}
            filtersOpen={filtersOpen}
            onToggleFilters={() => setFiltersOpen((v) => !v)}
          />
          {filtersOpen && <FilterPanel params={params} onChange={update} />}
          <ActiveFilters params={params} onChange={update} />
          {hasAnyFilter(params) && (
            <button
              type="button"
              onClick={() => update({ ...NO_FILTERS })}
              className="mt-2 text-sm text-blue-700 dark:text-blue-400 hover:underline min-h-[32px]"
            >
              Clear search
            </button>
          )}
          <div className="mt-4">
            <SearchResults
              results={results}
              total={total}
              loading={loading}
              loaded={loaded}
              error={error}
              page={params.page}
              sort={params.sort}
              onPage={changePage}
              onSort={(sort) => update({ sort })}
              onFilter={addFilter}
              hrefFor={hrefFor}
              resolvedAliases={resolvedAliases}
              resultsRef={resultsRef}
            />
          </div>
        </>
      )}
    </div>
  );
}
