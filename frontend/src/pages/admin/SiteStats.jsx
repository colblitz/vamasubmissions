import { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Spinner from "../../components/ui/Spinner";

const PERIODS = [
  { key: "day", label: "Past day" },
  { key: "week", label: "7 days" },
  { key: "month", label: "30 days" },
  { key: "all", label: "All time" },
];

const SEARCH_TABS = [
  { key: "chars", label: "Characters", field: "most_popular_chars" },
  { key: "series", label: "Series", field: "most_popular_series" },
  { key: "tags", label: "Tags", field: "most_popular_tags" },
];

const pill = (active) =>
  `px-3 py-1.5 text-sm rounded-md min-h-[36px] transition-colors ${
    active
      ? "bg-blue-600 text-white font-medium"
      : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
  }`;

const Pills = ({ options, value, onChange, label }) => (
  <div
    role="group"
    aria-label={label}
    className="flex flex-wrap gap-1 bg-white dark:bg-gray-800 ring-1 ring-gray-200 dark:ring-gray-700 rounded-lg p-1 w-fit"
  >
    {options.map((o) => (
      <button
        key={o.key}
        type="button"
        aria-pressed={value === o.key}
        onClick={() => onChange(o.key)}
        className={pill(value === o.key)}
      >
        {o.label}
      </button>
    ))}
  </div>
);

function VisitorCard({ count, label, color, items, empty = "Nobody yet" }) {
  const [open, setOpen] = useState(false);
  return (
    <Card padding="p-4">
      <div className={`text-3xl font-bold tabular-nums ${color}`}>{count}</div>
      <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
        {label}
      </div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mt-3 text-xs text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 underline"
      >
        {open ? "Hide list" : "Show list"}
      </button>
      {open && (
        <ul className="mt-2 max-h-40 overflow-y-auto space-y-0.5 text-xs text-gray-800 dark:text-gray-200">
          {items.length === 0 && <li>{empty}</li>}
          {items.map((i) => (
            <li key={i.key} className="flex justify-between gap-3">
              <span className="truncate">{i.name}</span>
              {i.note && (
                <span className="text-gray-600 dark:text-gray-400 tabular-nums shrink-0">
                  {i.note}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const CountTable = ({ rows, nameHeader, nameKey, empty }) =>
  rows.length === 0 ? (
    <p className="text-sm text-gray-600 dark:text-gray-400">{empty}</p>
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-700 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
            <th scope="col" className="pb-2 pr-4 font-medium w-8">
              #
            </th>
            <th scope="col" className="pb-2 pr-4 font-medium">
              {nameHeader}
            </th>
            <th scope="col" className="pb-2 font-medium text-right">
              Count
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((row, i) => (
            <tr
              key={row[nameKey]}
              className="border-t border-gray-100 dark:border-gray-700"
            >
              <td className="py-2 pr-4 text-gray-600 dark:text-gray-400">
                {i + 1}
              </td>
              <td className="py-2 pr-4 text-gray-900 dark:text-gray-100">
                {row[nameKey]}
              </td>
              <td className="py-2 text-right text-gray-900 dark:text-gray-100">
                {row.count.toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

/** Owner: who visited and what they searched for, over a chosen period. Counted as it happens. */
export default function SiteStats() {
  const [period, setPeriod] = useState("all");
  const [searchTab, setSearchTab] = useState("chars");
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/api/admin/site-stats", {
        params: { period },
      });
      setStats(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load stats");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  const names = (list) => list.map((n) => ({ key: n, name: n }));
  const popular = stats?.[SEARCH_TABS.find((t) => t.key === searchTab).field];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pills
          label="Period"
          options={PERIODS}
          value={period}
          onChange={setPeriod}
        />
        <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </Button>
      </div>

      <Alert tone="error" onDismiss={() => setError("")}>
        {error}
      </Alert>

      {!stats ? (
        !error && <Spinner className="py-16" />
      ) : (
        <>
          <section aria-labelledby="visitors-heading">
            <h2
              id="visitors-heading"
              className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3"
            >
              Unique visitors
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <VisitorCard
                count={stats.unique_visitors_by_login}
                label="Logged in"
                color="text-amber-600 dark:text-amber-400"
                items={names(stats.visitor_names_by_login)}
              />
              <VisitorCard
                count={stats.unique_visitors_by_search}
                label="Searched"
                color="text-blue-600 dark:text-blue-400"
                items={names(stats.visitor_names_by_search)}
              />
              <VisitorCard
                count={stats.unique_visitors_by_guest_ip}
                label="Guests (distinct IPs)"
                color="text-green-700 dark:text-green-400"
                items={stats.guest_ips.map((g) => ({
                  key: g.ip,
                  name: g.ip,
                  note: `${g.searches.toLocaleString()} ${g.searches === 1 ? "search" : "searches"}`,
                }))}
              />
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
              Guests share one password, so they are counted by IP address.
              People on the same network count once; one person on two networks
              counts twice.
            </p>
          </section>

          <Card padding="p-5">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">
              Searches per user
            </h2>
            <p className="text-xs text-gray-600 dark:text-gray-400 mb-3">
              Patrons only; page 1 of each search, so paging does not count
              again.
            </p>
            <CountTable
              rows={stats.searches_per_user}
              nameKey="username"
              nameHeader="Username"
              empty="No searches in this period."
            />
          </Card>

          <Card padding="p-5">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
              Most popular searches
            </h2>
            <Pills
              label="Kind of search"
              options={SEARCH_TABS}
              value={searchTab}
              onChange={setSearchTab}
            />
            <div className="mt-4">
              <CountTable
                rows={popular}
                nameKey="term"
                nameHeader="Search term"
                empty="No data for this period."
              />
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
