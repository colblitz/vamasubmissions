import { useState } from "react";
import api from "../../services/api";

/**
 * Tags of a post as chips: confirmed ones (dark) first, then the model's suggestions (light, dashed),
 * most distinctive first. Shows what the server sends (10) and a "show all N" button that loads the rest.
 *
 * @param {number} postId - Post id (for loading the full list)
 * @param {array} items - [{label, state: "confirmed" | "suggested"}]
 * @param {number} total - How many tags the post has in all
 */
export default function TagChips({ postId, items = [], total = 0 }) {
  const [all, setAll] = useState(null);
  const [loading, setLoading] = useState(false);

  const shown = all || items;
  const hidden = Math.max(total - items.length, 0);

  const showAll = async (e) => {
    e.stopPropagation();
    if (all) {
      setAll(null);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get(`/api/posts/${postId}/tags`);
      const confirmed = data.confirmed.map((t) => ({
        label: t.label,
        state: "confirmed",
      }));
      const likely = data.reviewed
        ? []
        : data.likely.map((t) => ({ label: t.label, state: "suggested" }));
      setAll([...confirmed, ...likely]);
    } catch (err) {
      console.error("Failed to load tags", err);
    } finally {
      setLoading(false);
    }
  };

  if (shown.length === 0) return null;

  return (
    <>
      {shown.map((t) => (
        <span
          key={t.label}
          className={`px-2 py-0.5 rounded text-xs ${
            t.state === "confirmed"
              ? "bg-slate-700 text-white"
              : "bg-white text-slate-600 border border-dashed border-slate-400"
          }`}
          title={t.state === "confirmed" ? "Tag" : "Suggested by the tagger"}
        >
          {t.label}
        </span>
      ))}
      {(hidden > 0 || all) && (
        <button
          onClick={showAll}
          className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs hover:bg-gray-200"
        >
          {loading ? "…" : all ? "show fewer" : `show all ${total}`}
        </button>
      )}
    </>
  );
}
