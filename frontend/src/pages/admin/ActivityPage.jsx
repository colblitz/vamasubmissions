import { useState, useEffect } from "react";
import api from "../../services/api";
import SuggestGlobalEditForm from "../../components/edits/SuggestGlobalEditForm";
import PendingGlobalEdits from "../../components/edits/PendingGlobalEdits";

/**
 * Admin: who has been reviewing and editing, the edit history with undo, and bulk edits of names.
 */
export default function ActivityPage() {
  const [tab, setTab] = useState("people"); // people | history | bulk
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState([]);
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
    else loadGlobal();
  }, [tab]);

  const undo = async (id) => {
    if (!window.confirm("Undo this change?")) return;
    try {
      await api.post(`/api/edits/history/${id}/undo`);
      setMessage("Undone");
      setTimeout(() => setMessage(""), 3000);
      loadHistory();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not undo");
    }
  };

  const tabClass = (t) =>
    `px-4 py-3 min-h-[44px] font-medium border-b-2 ${
      tab === t
        ? "border-blue-600 text-blue-700"
        : "border-transparent text-gray-600 hover:text-gray-900"
    }`;

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-4">Activity</h1>
      <div className="flex gap-2 border-b border-gray-300 mb-6">
        <button className={tabClass("people")} onClick={() => setTab("people")}>
          People
        </button>
        <button
          className={tabClass("history")}
          onClick={() => setTab("history")}
        >
          Edit history
        </button>
        <button className={tabClass("bulk")} onClick={() => setTab("bulk")}>
          Bulk edits
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}
      {message && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded mb-4">
          {message}
        </div>
      )}

      {tab === "people" && stats && (
        <div className="bg-white rounded-lg shadow overflow-x-auto">
          <div className="px-4 py-3 text-sm text-gray-600 border-b border-gray-200">
            {stats.progress.reviewed.toLocaleString()} of{" "}
            {stats.progress.total.toLocaleString()} posts reviewed
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr>
                <th className="px-4 py-2">User</th>
                <th className="px-4 py-2 text-right">Posts reviewed</th>
                <th className="px-4 py-2 text-right">Last 30 days</th>
                <th className="px-4 py-2 text-right">Changes made</th>
                <th className="px-4 py-2">Last active</th>
              </tr>
            </thead>
            <tbody>
              {stats.users.map((u) => (
                <tr key={u.user_id} className="border-t border-gray-100">
                  <td className="px-4 py-2 text-gray-900">{u.username}</td>
                  <td className="px-4 py-2 text-right">{u.reviews}</td>
                  <td className="px-4 py-2 text-right">{u.recent_reviews}</td>
                  <td className="px-4 py-2 text-right">{u.edits}</td>
                  <td className="px-4 py-2 text-gray-600">
                    {u.last_active
                      ? new Date(u.last_active).toLocaleDateString()
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "history" && (
        <div className="space-y-2">
          {history.map((h) => (
            <div
              key={h.id}
              className="bg-white rounded-lg shadow p-3 flex items-center gap-3"
            >
              {h.post_thumbnail && (
                <img
                  src={h.post_thumbnail}
                  alt=""
                  className="w-14 h-14 object-cover rounded"
                />
              )}
              <div className="flex-1 min-w-0 text-sm">
                <div className="font-medium text-gray-900 truncate">
                  {h.post_title}
                </div>
                <div className="text-gray-700">
                  {h.field_name}:{" "}
                  <span
                    className={
                      h.action === "ADD" ? "text-green-700" : "text-red-700"
                    }
                  >
                    {h.action === "ADD" ? "+" : "−"}
                    {h.value}
                  </span>
                </div>
                <div className="text-xs text-gray-500">
                  {h.suggester_username} ·{" "}
                  {new Date(h.applied_at).toLocaleString()}
                </div>
              </div>
              {h.action !== "REJECTED" && (
                <button
                  onClick={() => undo(h.id)}
                  className="px-3 py-2 text-xs bg-gray-200 rounded hover:bg-gray-300 min-h-[40px]"
                >
                  Undo
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "bulk" && (
        <>
          <p className="text-sm text-gray-600 mb-4">
            Rename or add a character or series name across many posts. Tags are
            edited per post.
          </p>
          <SuggestGlobalEditForm onSuccess={loadGlobal} />
          <PendingGlobalEdits
            globalEdits={globalEdits}
            onRefresh={loadGlobal}
          />
        </>
      )}
    </div>
  );
}
