import { useState, useEffect, useCallback, useRef } from "react";
import api from "../services/api";
import { useAuth } from "./useAuth";
import { sortImages } from "../utils/thumbnailSort";

const EMPTY_TAGS = { confirmed: [], likely: [], possible: [], rejected: [] };

const TIERS = Object.keys(EMPTY_TAGS);

/**
 * One post and everything a person can do to it: names, tags and the reviewed mark.
 * Names and the reviewed mark are applied on the server at once. Tag clicks are only a draft
 * (`draft`: tag id -> wanted on/off where that differs from what is saved, `extra`: tags typed in that
 * are in none of the lists) until saveTags() / markReviewed() send them in one request.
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
  const [draft, setDraft] = useState({});
  const [extra, setExtra] = useState([]);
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
    setDraft({});
    setExtra([]);
    (async () => {
      try {
        const [{ data }] = await Promise.all([
          api.get(`/api/posts/${postId}`),
          loadTags(),
        ]);
        if (cancelled) return;
        setPost({
          ...data,
          images: sortImages(data.thumbnail_urls, data.thumbnail_sizes),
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

  const savedOn = useCallback(
    (tier) => tier === "confirmed" || (tier === "likely" && !post?.reviewed),
    [post?.reviewed],
  );

  /** Tick or untick a tag (a draft until saved). `tier` is where the tag is listed. */
  const toggleTag = useCallback(
    (item, tier) => {
      const saved = savedOn(tier);
      setDraft((d) => {
        const now = d[item.id] ?? saved;
        const next = { ...d };
        if (!now === saved) delete next[item.id];
        else next[item.id] = !now;
        return next;
      });
    },
    [savedOn],
  );

  /** A tag picked in "Add a tag": switch it on if it is listed, otherwise keep it as a new one. */
  const addTag = useCallback(
    (label) => {
      const key = label.trim().toLowerCase();
      for (const tier of TIERS) {
        const item = tags[tier].find((t) => t.label.toLowerCase() === key);
        if (!item) continue;
        setDraft((d) => {
          const next = { ...d };
          if (savedOn(tier)) delete next[item.id];
          else next[item.id] = true;
          return next;
        });
        return;
      }
      setExtra((list) =>
        list.some((e) => e.label.toLowerCase() === key)
          ? list
          : [...list, { id: `new:${key}`, label: label.trim() }],
      );
    },
    [tags, savedOn],
  );

  const removeExtra = useCallback(
    (item) => setExtra((list) => list.filter((e) => e.id !== item.id)),
    [],
  );

  const discard = useCallback(() => {
    setDraft({});
    setExtra([]);
  }, []);

  /** Send the draft (and, for "Looks right", keep the tagger's likely tags) in one request. */
  const commit = useCallback(
    async (review) => {
      const add = extra.map((e) => e.label);
      const remove = [];
      for (const tier of TIERS) {
        for (const item of tags[tier]) {
          const saved = savedOn(tier);
          const want = draft[item.id] ?? saved;
          if (
            want &&
            (draft[item.id] !== undefined || (review && tier === "likely"))
          )
            add.push(item.label);
          else if (!want && draft[item.id] !== undefined)
            remove.push(item.label);
        }
      }
      const data = await send(
        { tagsAdd: add, tagsRemove: remove },
        review ? true : undefined,
      );
      if (!data) return false;
      setDraft({});
      setExtra([]);
      await loadTags().catch(() => {});
      return true;
    },
    [draft, extra, tags, savedOn, send, loadTags],
  );

  const saveTags = useCallback(() => commit(false), [commit]);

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

  /** "Looks right": save the draft, keep the tagger's likely tags and mark the post reviewed. */
  const markReviewed = useCallback(() => commit(true), [commit]);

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
    draft,
    extra,
    dirtyCount: Object.keys(draft).length + extra.length,
    toggleTag,
    addTag,
    removeExtra,
    saveTags,
    discard,
    addName,
    removeName,
    markReviewed,
    unreview,
    dismissError: () => setError(""),
  };
}
