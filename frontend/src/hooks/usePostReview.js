import { useState, useEffect, useCallback, useRef } from "react";
import api from "../services/api";
import { useAuth } from "./useAuth";
import { sortThumbnails } from "../utils/thumbnailSort";

const EMPTY_TAGS = { confirmed: [], likely: [], possible: [], rejected: [] };
const byWeight = (a, b) => b.w - a.w || a.label.localeCompare(b.label);

function moveTag(tags, item, to) {
  const next = {};
  for (const tier of Object.keys(EMPTY_TAGS)) {
    next[tier] = tags[tier].filter((t) => t.id !== item.id);
  }
  next[to] = [...next[to], item].sort(byWeight);
  return next;
}

/**
 * One post and everything a person can do to it: names, tags and the reviewed mark.
 * Changes are applied on the server at once; tag clicks also update the screen right away
 * and are undone by reloading if the server refuses.
 */
export default function usePostReview(postId) {
  const { isGuest } = useAuth();
  const [post, setPost] = useState(null);
  const [tags, setTags] = useState(EMPTY_TAGS);
  const [groups, setGroups] = useState([]);
  const [hints, setHints] = useState([]);
  const [suggestions, setSuggestions] = useState({
    characters: [],
    series: [],
  });
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(0);
  const current = useRef(postId);
  current.current = postId;

  const loadTags = useCallback(async () => {
    const { data } = await api.get(`/api/posts/${postId}/tags`);
    if (current.current !== postId) return;
    setTags({
      confirmed: data.confirmed,
      likely: data.likely,
      possible: data.possible,
      rejected: data.rejected,
    });
    setGroups(data.groups || []);
    setHints(data.character_hints || []);
    setSuggestions(data.name_suggestions || { characters: [], series: [] });
  }, [postId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setError("");
    setPost(null);
    setTags(EMPTY_TAGS);
    (async () => {
      try {
        const [{ data }] = await Promise.all([
          api.get(`/api/posts/${postId}`),
          loadTags(),
        ]);
        if (cancelled) return;
        setPost({
          ...data,
          thumbnail_urls: sortThumbnails(data.thumbnail_urls || []),
        });
        if (!isGuest) api.post(`/api/posts/${postId}/view`).catch(() => {});
      } catch (err) {
        if (cancelled) return;
        if (err.response?.status === 404) setNotFound(true);
        else setError(err.response?.data?.detail || "Could not load the post");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [postId, loadTags, isGuest]);

  const send = useCallback(
    async (change, markReviewed) => {
      setPending((n) => n + 1);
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
        const { data } = await api.post(`/api/posts/${postId}/edit`, body);
        if (current.current !== postId) return null;
        setPost(
          (p) =>
            p && {
              ...p,
              characters: data.characters,
              series: data.series,
              reviewed: data.reviewed,
              reviewed_at: data.reviewed_at,
            },
        );
        return data;
      } catch (err) {
        setError(err.response?.data?.detail || "Could not save that change");
        loadTags().catch(() => {});
        return null;
      } finally {
        setPending((n) => n - 1);
      }
    },
    [postId, loadTags],
  );

  /** Tick or untick a tag. `tier` is where the tag is listed now. */
  const toggleTag = useCallback(
    (item, tier) => {
      const checked =
        tier === "confirmed" || (tier === "likely" && !post?.reviewed);
      setTags((t) => moveTag(t, item, checked ? "rejected" : "confirmed"));
      return send(
        checked ? { tagsRemove: [item.label] } : { tagsAdd: [item.label] },
      );
    },
    [post?.reviewed, send],
  );

  const addTag = useCallback(
    async (label) => {
      const data = await send({ tagsAdd: [label] });
      if (data) await loadTags().catch(() => {});
    },
    [send, loadTags],
  );

  const addName = useCallback(
    (kind, value) =>
      send(
        kind === "characters" ? { charsAdd: [value] } : { seriesAdd: [value] },
      ),
    [send],
  );
  const removeName = useCallback(
    (kind, value) =>
      send(
        kind === "characters"
          ? { charsRemove: [value] }
          : { seriesRemove: [value] },
      ),
    [send],
  );

  /** "Looks right": keep the tagger's likely tags and mark the post reviewed. */
  const markReviewed = useCallback(async () => {
    const labels = post?.reviewed ? [] : tags.likely.map((t) => t.label);
    const data = await send({ tagsAdd: labels }, true);
    if (data) {
      setTags((t) => ({
        ...t,
        confirmed: [...t.confirmed, ...t.likely].sort(byWeight),
        likely: [],
      }));
    }
    return !!data;
  }, [post?.reviewed, tags.likely, send]);

  const unreview = useCallback(() => send({}, false), [send]);

  return {
    post,
    tags,
    groups,
    hints,
    suggestions,
    loading,
    notFound,
    error,
    saving: pending > 0,
    toggleTag,
    addTag,
    addName,
    removeName,
    markReviewed,
    unreview,
    dismissError: () => setError(""),
  };
}
