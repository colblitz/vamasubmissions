import { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import TypeAhead from "./TypeAhead";

const CHAR_STYLE = { backgroundColor: "hsl(0deg 75% 36%)", color: "#ffffff" };
const SERIES_STYLE = {
  backgroundColor: "hsl(19deg 33% 90%)",
  color: "hsl(19deg 33% 20%)",
};

function Chip({ children, style, className = "", onRemove, title }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${className}`}
      style={style}
      title={title}
    >
      {children}
      {onRemove && (
        <button
          onClick={onRemove}
          className="opacity-70 hover:opacity-100 leading-none px-0.5"
          aria-label={`Remove ${children}`}
        >
          ×
        </button>
      )}
    </span>
  );
}

function SuggestedChip({ item, onConfirm, onReject }) {
  return (
    <span
      className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded text-xs bg-white text-slate-700 border border-dashed border-slate-400"
      title={
        item.score != null
          ? `best image ${item.score.toFixed(2)}, ${item.n7} images at 0.7 or more, on ${item.n_posts} posts`
          : ""
      }
    >
      {item.label}
      <button
        onClick={onConfirm}
        className="text-green-700 hover:bg-green-100 rounded px-1 leading-none"
        aria-label={`Confirm ${item.label}`}
        title="Yes, this post has this tag"
      >
        ✓
      </button>
      {onReject && (
        <button
          onClick={onReject}
          className="text-red-700 hover:bg-red-100 rounded px-1 leading-none"
          aria-label={`Reject ${item.label}`}
          title="No, this post does not have this tag"
        >
          ×
        </button>
      )}
    </span>
  );
}

function NameSuggestions({ values, onPick, disabled }) {
  if (!values || values.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 mb-2">
      <span className="text-xs text-gray-500">Suggested:</span>
      {values.map((v) => (
        <button
          key={v}
          disabled={disabled}
          onClick={() => onPick(v)}
          className="px-2 py-0.5 rounded text-xs bg-white text-slate-700 border border-dashed border-slate-400 hover:bg-green-50 disabled:opacity-50"
          title="Add this name to the post"
        >
          + {v}
        </button>
      ))}
    </div>
  );
}

/**
 * Everything a person can do to one post: edit characters, series and tags (each change applies at
 * once), confirm or reject the tagger's suggestions, and mark the post reviewed ("I looked at all of it").
 *
 * @param {object} post - {id, characters, series, tags, reviewed, reviewed_at}
 * @param {function} onUpdate - called with the server's new state of the post after every change
 * @param {function} onReviewed - called after the post was marked reviewed
 * @param {boolean} startOpen - show the lower-confidence suggestions right away
 */
export default function PostReviewPanel({
  post,
  onUpdate,
  onReviewed,
  startOpen = false,
}) {
  const [state, setState] = useState({
    characters: post.characters || [],
    series: post.series || [],
    reviewed: !!post.reviewed,
    reviewed_at: post.reviewed_at,
  });
  const [tiers, setTiers] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPossible, setShowPossible] = useState(startOpen);
  const [showRejected, setShowRejected] = useState(false);

  const loadTiers = useCallback(async () => {
    try {
      const { data } = await api.get(`/api/posts/${post.id}/tags`);
      setTiers(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load tags");
    }
  }, [post.id]);

  useEffect(() => {
    setState({
      characters: post.characters || [],
      series: post.series || [],
      reviewed: !!post.reviewed,
      reviewed_at: post.reviewed_at,
    });
    setTiers(null);
    setError("");
    loadTiers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id, loadTiers]);

  const send = async (change, markReviewed) => {
    setBusy(true);
    setError("");
    try {
      const body = {
        tags: { add: change.tagsAdd || [], remove: change.tagsRemove || [] },
        characters: {
          add: change.charsAdd || [],
          remove: change.charsRemove || [],
        },
        series: {
          add: change.seriesAdd || [],
          remove: change.seriesRemove || [],
        },
      };
      if (markReviewed !== undefined) body.mark_reviewed = markReviewed;
      const { data } = await api.post(`/api/posts/${post.id}/edit`, body);
      setState({
        characters: data.characters,
        series: data.series,
        reviewed: data.reviewed,
        reviewed_at: data.reviewed_at,
      });
      if (onUpdate) onUpdate(data);
      await loadTiers();
      if (markReviewed === true && onReviewed) onReviewed(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not save that change");
    } finally {
      setBusy(false);
    }
  };

  const likely = tiers?.likely || [];
  const confirmed = tiers?.confirmed || [];
  const possible = tiers?.possible || [];
  const rejected = tiers?.rejected || [];
  const hints = tiers?.character_hints || [];
  const nameSuggestions = tiers?.name_suggestions || {
    characters: [],
    series: [],
  };

  return (
    <div className="space-y-4 text-sm" onClick={(e) => e.stopPropagation()}>
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded">
          {error}
        </div>
      )}

      {/* Characters */}
      <div>
        <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
          Characters
        </div>
        <div className="flex flex-wrap gap-1 mb-2">
          {state.characters.length === 0 && (
            <span className="text-xs text-gray-500">none yet</span>
          )}
          {state.characters.map((c) => (
            <Chip
              key={c}
              style={CHAR_STYLE}
              onRemove={() => send({ charsRemove: [c] })}
            >
              {c}
            </Chip>
          ))}
        </div>
        <NameSuggestions
          values={nameSuggestions.characters}
          disabled={busy}
          onPick={(v) => send({ charsAdd: [v] })}
        />
        <TypeAhead
          kind="characters"
          placeholder="Add a character…"
          disabled={busy}
          onPick={(v) => send({ charsAdd: [v] })}
        />
        {hints.length > 0 && (
          <div className="text-xs text-gray-500 mt-1">
            The tagger sees: {hints.join(", ")}
          </div>
        )}
      </div>

      {/* Series */}
      <div>
        <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
          Series
        </div>
        <div className="flex flex-wrap gap-1 mb-2">
          {state.series.length === 0 && (
            <span className="text-xs text-gray-500">none yet</span>
          )}
          {state.series.map((s) => (
            <Chip
              key={s}
              style={SERIES_STYLE}
              onRemove={() => send({ seriesRemove: [s] })}
            >
              {s}
            </Chip>
          ))}
        </div>
        <NameSuggestions
          values={nameSuggestions.series}
          disabled={busy}
          onPick={(v) => send({ seriesAdd: [v] })}
        />
        <TypeAhead
          kind="series"
          placeholder="Add a series…"
          disabled={busy}
          onPick={(v) => send({ seriesAdd: [v] })}
        />
      </div>

      {/* Tags */}
      <div>
        <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
          Tags
        </div>
        {!tiers ? (
          <div className="text-xs text-gray-500">loading…</div>
        ) : (
          <>
            <div className="flex flex-wrap gap-1 mb-2">
              {confirmed.length === 0 && (
                <span className="text-xs text-gray-500">
                  no confirmed tags yet
                </span>
              )}
              {confirmed.map((t) => (
                <Chip
                  key={t.id}
                  className="bg-slate-700 text-white"
                  onRemove={() => send({ tagsRemove: [t.label] })}
                >
                  {t.label}
                </Chip>
              ))}
            </div>

            {likely.length > 0 && (
              <div className="mb-2">
                <div className="text-xs text-gray-600 mb-1">
                  Suggested by the tagger ({likely.length}) — ✓ keeps a tag, ×
                  says it is wrong
                </div>
                <div className="flex flex-wrap gap-1">
                  {likely.map((t) => (
                    <SuggestedChip
                      key={t.id}
                      item={t}
                      onConfirm={() => send({ tagsAdd: [t.label] })}
                      onReject={() => send({ tagsRemove: [t.label] })}
                    />
                  ))}
                </div>
              </div>
            )}

            {possible.length > 0 && (
              <div className="mb-2">
                <button
                  onClick={() => setShowPossible((v) => !v)}
                  className="text-xs text-blue-700 hover:underline"
                >
                  {showPossible
                    ? "hide"
                    : `show ${possible.length} less likely tags`}
                </button>
                {showPossible && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {possible.map((t) => (
                      <SuggestedChip
                        key={t.id}
                        item={t}
                        onConfirm={() => send({ tagsAdd: [t.label] })}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {rejected.length > 0 && (
              <div className="mb-2">
                <button
                  onClick={() => setShowRejected((v) => !v)}
                  className="text-xs text-gray-600 hover:underline"
                >
                  {showRejected
                    ? "hide removed tags"
                    : `${rejected.length} removed tag${rejected.length === 1 ? "" : "s"}`}
                </button>
                {showRejected && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {rejected.map((t) => (
                      <SuggestedChip
                        key={t.id}
                        item={t}
                        onConfirm={() => send({ tagsAdd: [t.label] })}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
        <TypeAhead
          kind="tags"
          allTags
          placeholder="Add a tag…"
          disabled={busy}
          onPick={(v) => send({ tagsAdd: [v] })}
        />
      </div>

      {/* Reviewed */}
      <div className="border-t border-gray-200 pt-3 flex flex-wrap items-center gap-2">
        {state.reviewed ? (
          <>
            <span className="inline-flex items-center gap-1 text-green-700 font-medium">
              ✓ Reviewed
              {state.reviewed_at && (
                <span className="text-xs text-gray-500 font-normal">
                  {new Date(state.reviewed_at).toLocaleDateString()}
                </span>
              )}
            </span>
            <button
              onClick={() => send({}, false)}
              disabled={busy}
              className="px-3 py-2 text-xs bg-gray-200 text-gray-800 rounded hover:bg-gray-300 disabled:opacity-50 min-h-[40px]"
            >
              Not reviewed after all
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() =>
                send({ tagsAdd: likely.map((t) => t.label) }, true)
              }
              disabled={busy || !tiers}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 min-h-[44px] font-medium"
            >
              {likely.length > 0
                ? `Looks right — keep ${likely.length} suggested & mark reviewed`
                : "Looks right — mark reviewed"}
            </button>
            <span className="text-xs text-gray-500">
              Marks tags, characters and series as checked. You can also just
              fix one thing and leave the post for someone else.
            </span>
          </>
        )}
      </div>
    </div>
  );
}
