import { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import Tabs from "../ui/Tabs";
import Pagination from "../ui/Pagination";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import { Select } from "../ui/fields";
import { formatDate } from "../../utils/format";

const SUB_TABS = [
  { id: "characters", label: "Characters" },
  { id: "series", label: "Series" },
  { id: "tags", label: "Tags" },
  { id: "months", label: "By month" },
  { id: "days", label: "By day" },
];
const NO_ITEMS_LABEL = {
  characters: "No characters",
  series: "No series",
  tags: "No tags",
};

// Month and day names come as "2026-05" and "2026-05-17"
function itemLabel(tab, name) {
  if (tab === "months") {
    const [y, m] = name.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  }
  if (tab === "days") {
    const [y, m, d] = name.split("-").map(Number);
    return formatDate(new Date(y, m - 1, d));
  }
  return name;
}

/**
 * BrowseTab component - Browse all characters, series, tags, months, and days with counts
 * Click any item to filter posts by that value
 */
export default function BrowseTab({ onSelectItem }) {
  const [activeSubTab, setActiveSubTab] = useState("characters");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [sortBy, setSortBy] = useState("count"); // "count" or "alpha"
  const [noItemsCount, setNoItemsCount] = useState(0); // Count for no tags/characters/series
  const [startsWith, setStartsWith] = useState(null); // Letter filter for alpha sort
  const [tagGroups, setTagGroups] = useState([]); // semantic tag groups, for the Tags sub-tab
  const [group, setGroup] = useState(null); // selected group slug (Tags sub-tab), null = all
  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 0,
    limit: 32, // 8 rows x 4 columns on large screens
  });

  const fetchBrowseData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        sort_by: sortBy,
      };

      if (activeSubTab === "tags" && group) {
        params.group = group;
      }

      // Add starts_with parameter if in alpha mode and a letter is selected
      if (sortBy === "alpha" && startsWith) {
        params.starts_with = startsWith;
      }

      const response = await api.get(`/api/posts/browse/${activeSubTab}`, {
        params,
      });

      setItems(response.data.items || []);
      setPagination({
        page: response.data.page,
        total: response.data.total,
        totalPages: response.data.total_pages,
        limit: response.data.limit,
      });
    } catch (err) {
      console.error("Failed to fetch browse data:", err);
      setError("Failed to load browse data. Please try again.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [
    activeSubTab,
    pagination.page,
    pagination.limit,
    sortBy,
    startsWith,
    group,
  ]);

  // The group chips are loaded the first time the Tags sub-tab is opened
  useEffect(() => {
    if (activeSubTab !== "tags" || tagGroups.length > 0) return;
    api
      .get("/api/posts/tag-groups")
      .then((res) => setTagGroups(res.data || []))
      .catch((err) => console.error("Failed to fetch tag groups:", err));
  }, [activeSubTab, tagGroups.length]);

  const fetchNoItemsCount = useCallback(async () => {
    try {
      // Call the no-items-count endpoint for the current field type
      const response = await api.get(
        `/api/posts/browse/${activeSubTab}/no-items-count`,
      );
      setNoItemsCount(response.data.count || 0);
    } catch (err) {
      console.error("Failed to fetch no items count:", err);
      setNoItemsCount(0);
    }
  }, [activeSubTab]);

  const fetchBrowseByDate = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit,
      };

      const endpoint =
        activeSubTab === "months"
          ? "/api/posts/browse/months"
          : "/api/posts/browse/days";
      const response = await api.get(endpoint, { params });

      setItems(response.data.items || []);
      setPagination({
        page: response.data.page,
        total: response.data.total,
        totalPages: response.data.total_pages,
        limit: response.data.limit,
      });
    } catch (err) {
      console.error("Failed to fetch date browse data:", err);
      setError("Failed to load browse data. Please try again.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [activeSubTab, pagination.page, pagination.limit]);

  // Fetch browse data when sub-tab, sort, or startsWith changes
  useEffect(() => {
    if (activeSubTab === "months" || activeSubTab === "days") {
      fetchBrowseByDate();
    } else {
      fetchBrowseData();
    }
  }, [
    activeSubTab,
    pagination.page,
    sortBy,
    startsWith,
    fetchBrowseByDate,
    fetchBrowseData,
    reloadKey,
  ]);

  // Fetch count of posts with no items for current tab (only for character/series/tags)
  useEffect(() => {
    if (
      activeSubTab === "characters" ||
      activeSubTab === "series" ||
      activeSubTab === "tags"
    ) {
      fetchNoItemsCount();
    } else {
      setNoItemsCount(0);
    }
  }, [activeSubTab, fetchNoItemsCount]);

  const handleItemClick = (itemName) => {
    // Call parent callback to switch to search tab with this filter
    if (onSelectItem) {
      onSelectItem(activeSubTab, itemName);
    }
  };

  const handlePageChange = (newPage) => {
    // Clear startsWith when manually navigating pages
    setStartsWith(null);
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const handleGroupClick = (slug) => {
    setGroup(slug);
    setStartsWith(null);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleLetterClick = (letter) => {
    // Set the letter and reset to page 1
    // The backend will calculate the correct page based on the letter
    setStartsWith(letter);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const switchTab = (id) => {
    setActiveSubTab(id);
    setStartsWith(null);
    setPagination((prev) => ({ ...prev, page: 1 }));
    setSortBy((cur) =>
      id === "months" || id === "days"
        ? "date"
        : cur === "date"
          ? "count"
          : cur,
    );
  };

  const byDate = activeSubTab === "months" || activeSubTab === "days";
  const tabName = SUB_TABS.find((t) => t.id === activeSubTab)?.label;

  return (
    <div className="space-y-3">
      <Tabs
        className="-mt-2"
        label="Browse by"
        idPrefix="browse"
        value={activeSubTab}
        onChange={switchTab}
        tabs={SUB_TABS}
      >
        {!byDate && (
          <label className="flex items-center gap-2 pb-2 text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
            Sort by
            <Select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
              className="w-auto text-sm min-h-[36px] py-1"
            >
              <option value="count">Most popular</option>
              <option value="alpha">Alphabetical</option>
            </Select>
          </label>
        )}
      </Tabs>

      <div id="browse-panel" role="tabpanel" className="space-y-3">
        {activeSubTab === "tags" && tagGroups.length > 0 && (
          <div
            className="flex gap-1.5 overflow-x-auto py-1 px-1 -mx-1"
            role="radiogroup"
            aria-label="Tag group"
          >
            {[{ slug: null, name: "All" }, ...tagGroups]
              .filter((g) => g.slug === null || g.tags > 0)
              .map((g) => (
                <button
                  key={g.slug ?? "all"}
                  type="button"
                  role="radio"
                  aria-checked={group === g.slug}
                  onClick={() => handleGroupClick(g.slug)}
                  className={`px-3 py-1 rounded-full text-sm whitespace-nowrap transition-colors min-h-[32px] ${
                    group === g.slug
                      ? "bg-blue-600 text-white"
                      : "bg-white dark:bg-gray-800 ring-1 ring-gray-300 dark:ring-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                  }`}
                  title={g.tags ? `${g.tags} tags on ${g.posts} posts` : ""}
                >
                  {g.name}
                  {g.tags ? (
                    <span
                      className={`ml-1.5 text-xs ${group === g.slug ? "text-blue-100" : "text-gray-600 dark:text-gray-400"}`}
                    >
                      {g.tags}
                    </span>
                  ) : null}
                </button>
              ))}
          </div>
        )}

        {error && (
          <Alert
            tone="error"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReloadKey((n) => n + 1)}
              >
                Try again
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {loading && (
          <div
            className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-1.5"
            role="status"
            aria-label={`Loading ${tabName}`}
          >
            {Array.from({ length: 12 }, (_, i) => (
              <div
                key={i}
                className="h-11 rounded-lg bg-gray-200 dark:bg-gray-700 animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-1.5">
              {items.map((item) => (
                <button
                  type="button"
                  key={item.name}
                  onClick={() => handleItemClick(item.name)}
                  className="px-3 min-h-[44px] rounded-lg text-left bg-white dark:bg-gray-800 ring-1 ring-gray-200 dark:ring-gray-700 hover:ring-blue-400 dark:hover:ring-blue-500 hover:shadow-md transition-all"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span
                      className="font-medium text-gray-900 dark:text-gray-100 truncate"
                      title={itemLabel(activeSubTab, item.name)}
                    >
                      {itemLabel(activeSubTab, item.name)}
                    </span>
                    <span className="text-sm text-gray-600 dark:text-gray-400 shrink-0 tabular-nums">
                      {item.count.toLocaleString()}
                    </span>
                  </span>
                </button>
              ))}
            </div>

            {items.length === 0 && (
              <p className="text-center py-8 text-gray-600 dark:text-gray-400">
                Nothing to show here yet.
              </p>
            )}

            {noItemsCount > 0 && !(activeSubTab === "tags" && group) && (
              <button
                type="button"
                onClick={() => {
                  const fieldMap = {
                    characters: "no_characters",
                    series: "no_series",
                    tags: "no_tags",
                  };
                  onSelectItem?.(fieldMap[activeSubTab], true);
                }}
                className="w-full px-3 min-h-[44px] rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500 bg-gray-50 dark:bg-gray-900 hover:bg-gray-100 dark:hover:bg-gray-700 text-left transition-colors"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {NO_ITEMS_LABEL[activeSubTab]}
                  </span>
                  <span className="text-sm text-gray-600 dark:text-gray-400 tabular-nums">
                    {noItemsCount.toLocaleString()}
                  </span>
                </span>
              </button>
            )}

            {sortBy === "alpha" && !byDate && (
              <div
                className="flex justify-center items-center gap-1 flex-wrap"
                role="group"
                aria-label="Jump to a letter"
              >
                {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => {
                  const current =
                    items[0]?.name?.charAt(0).toUpperCase() === letter;
                  return (
                    <button
                      type="button"
                      key={letter}
                      onClick={() => handleLetterClick(letter)}
                      aria-current={current ? "true" : undefined}
                      aria-label={`Jump to ${letter}`}
                      className={`min-w-[32px] min-h-[36px] px-2 rounded text-sm ${
                        current
                          ? "bg-blue-600 text-white"
                          : "bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100 hover:bg-gray-300 dark:hover:bg-gray-600"
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            )}

            {pagination.totalPages > 1 && (
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onPage={handlePageChange}
              />
            )}

            <p className="text-center text-xs text-gray-600 dark:text-gray-400">
              {pagination.total.toLocaleString()} {tabName?.toLowerCase()}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
