import { useState, useEffect } from "react";
import api from "../../services/api";
import SuggestGlobalEditForm from "../../components/edits/SuggestGlobalEditForm";
import PendingGlobalEdits from "../../components/edits/PendingGlobalEdits";
import Tabs from "../../components/ui/Tabs";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Spinner from "../../components/ui/Spinner";
import SiteStats from "./SiteStats";
import { useConfirm } from "../../components/ui/confirmContext";
import usePageTitle from "../../hooks/usePageTitle";
import { formatDate, formatDateTime } from "../../utils/format";

const FIELD_ORDER = ["characters", "series", "tags"];

function headline(h) {
  if (h.kind === "review") return `Reviewed by ${h.username}`;
  if (h.kind === "unreview") return `Marked not reviewed by ${h.username}`;
  const fields = FIELD_ORDER.filter((f) =>
    h.changes.some((c) => c.field_name === f),
  );
  const list =
    fields.length > 1
      ? `${fields.slice(0, -1).join(", ")} and ${fields[fields.length - 1]}`
      : fields[0];
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} changed by ${h.username}`;
}

/**
 * Owner: who has been reviewing and editing, the edit history with undo, bulk edits of names, and site usage stats.
 */
export default function ActivityPage() {
  usePageTitle("Activity");
  const confirm = useConfirm();
  const [tab, setTab] = useState("people"); // people | history | bulk | site
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState(null);
  const [globalEdits, setGlobalEdits] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadStats = async () => {
    try {
      const { data } = await api.get("/api/review/stats", {
        params: { days: 30 },
      });
      setStats(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load review stats");
    }
  };

  const loadHistory = async () => {
    try {
      const { data } = await api.get("/api/edits/history", {
        params: { limit: 50 },
      });
      setHistory(data.history);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load history");
    }
  };

  const loadGlobal = async () => {
    try {
      const { data } = await api.get("/api/global-edits/pending");
      setGlobalEdits(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load bulk edits");
    }
  };

  useEffect(() => {
    setError("");
    if (tab === "people") loadStats();
    else if (tab === "history") loadHistory();
    else if (tab === "bulk") loadGlobal();
  }, [tab]);

  const undo = async (entry) => {
    const ok = await confirm({
      title: "Undo these changes?",
      message: "The post goes back to how it was before this edit.",
      confirmLabel: "Undo",
    });
    if (!ok) return;
    try {
      for (const c of [...entry.changes].reverse()) {
        await api.post(`/api/edits/history/${c.id}/undo`);
      }
      setMessage("Undone");
      setTimeout(() => setMessage(""), 4000);
      loadHistory();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not undo");
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">
        Activity
      </h1>
      <Tabs
        className="mb-6"
        label="Activity"
        idPrefix="activity"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "people", label: "People" },
          { id: "history", label: "Edit history" },
          { id: "bulk", label: "Bulk edits" },
          { id: "site", label: "Site stats" },
        ]}
      />

      <Alert tone="error" className="mb-4" onDismiss={() => setError("")}>
        {error}
      </Alert>
      <Alert tone="success" className="mb-4">
        {message}
      </Alert>

      <div id="activity-panel" role="tabpanel">
        {tab === "people" &&
          (stats ? (
            <Card padding="" className="overflow-x-auto">
              <div className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                {stats.progress.reviewed.toLocaleString()} of{" "}
                {stats.progress.total.toLocaleString()} posts reviewed
              </div>
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900 text-left text-gray-700 dark:text-gray-300">
                  <tr>
                    <th scope="col" className="px-4 py-2">
                      User
                    </th>
                    <th scope="col" className="px-4 py-2 text-right">
                      Posts reviewed
                    </th>
                    <th scope="col" className="px-4 py-2 text-right">
                      Last 30 days
                    </th>
                    <th scope="col" className="px-4 py-2 text-right">
                      Changes made
                    </th>
                    <th scope="col" className="px-4 py-2">
                      Last active
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {stats.users.map((u) => (
                    <tr
                      key={u.user_id}
                      className="border-t border-gray-100 dark:border-gray-700"
                    >
                      <td className="px-4 py-2 text-gray-900 dark:text-gray-100">
                        {u.username}
                      </td>
                      <td className="px-4 py-2 text-right">{u.reviews}</td>
                      <td className="px-4 py-2 text-right">
                        {u.recent_reviews}
                      </td>
                      <td className="px-4 py-2 text-right">{u.edits}</td>
                      <td className="px-4 py-2 text-gray-600 dark:text-gray-400">
                        {u.last_active ? formatDate(u.last_active) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ) : (
            !error && <Spinner className="py-16" />
          ))}

        {tab === "history" &&
          (history === null ? (
            !error && <Spinner className="py-16" />
          ) : history.length === 0 ? (
            <p className="text-center py-12 text-gray-600 dark:text-gray-400">
              No edits yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {history.map((h) => (
                <li key={`${h.post_id}-${h.user_id}-${h.applied_at}-${h.kind}`}>
                  <Card padding="p-3" className="flex items-center gap-3">
                    {h.post_thumbnail && (
                      <img
                        src={h.post_thumbnail}
                        alt=""
                        loading="lazy"
                        className="w-14 h-14 object-cover rounded"
                      />
                    )}
                    <div className="flex-1 min-w-0 text-sm">
                      <div className="font-medium text-gray-900 dark:text-gray-100 truncate">
                        {h.post_title}
                      </div>
                      <div className="text-gray-900 dark:text-gray-100">
                        {headline(h)}
                      </div>
                      {FIELD_ORDER.map((f) => {
                        const changes = h.changes.filter(
                          (c) => c.field_name === f,
                        );
                        return changes.length > 0 ? (
                          <div
                            key={f}
                            className="text-gray-700 dark:text-gray-300"
                          >
                            {f}:{" "}
                            {changes.map((c) => (
                              <span
                                key={c.id}
                                className={`mr-2 ${
                                  c.action === "ADD"
                                    ? "text-green-800 dark:text-green-400"
                                    : "text-red-700 dark:text-red-400"
                                }`}
                              >
                                {c.action === "ADD" ? "+" : "−"}
                                {c.value}
                              </span>
                            ))}
                          </div>
                        ) : null;
                      })}
                      <div className="text-xs text-gray-600 dark:text-gray-400">
                        {formatDateTime(h.applied_at)}
                      </div>
                    </div>
                    {h.changes.length > 0 && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => undo(h)}
                      >
                        Undo
                      </Button>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
          ))}

        {tab === "bulk" && (
          <>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Rename or add a character or series name across many posts. Tags
              are edited per post.
            </p>
            <SuggestGlobalEditForm onSuccess={loadGlobal} />
            <PendingGlobalEdits
              globalEdits={globalEdits}
              onRefresh={loadGlobal}
            />
          </>
        )}

        {tab === "site" && <SiteStats />}
      </div>
    </div>
  );
}
