import { useState, useEffect } from "react";
import api from "../services/api";
import {
  PAGE_SIZE,
  parseSearch,
  toApiParams,
  toQueryString,
} from "../utils/searchQuery";

// Pages of search results already fetched, so stepping through a page costs no requests
const cache = new Map();

async function fetchPage(from, page) {
  const params = { ...parseSearch(new URLSearchParams(from)), page };
  const key = toQueryString(params, { withView: false });
  if (!cache.has(key)) {
    const { data } = await api.get("/api/posts/search", {
      params: toApiParams(params),
    });
    cache.set(key, {
      ids: (data.posts || []).map((p) => p.id),
      total: data.total || 0,
    });
    if (cache.size > 12) cache.delete(cache.keys().next().value);
  }
  return { ...cache.get(key), key };
}

/**
 * The posts before and after this one in the search it was opened from.
 *
 * @param {number} postId
 * @param {string|null} from - the search's query string (as stored in /post/:id?from=..., "" is the plain
 *   list of all posts), or null when the post was opened without a search
 * @returns {{prev, next, position, total}} prev / next are {id, from} or null; position is 1-based
 */
export default function usePostNeighbors(postId, from) {
  const [info, setInfo] = useState({
    prev: null,
    next: null,
    position: null,
    total: null,
  });

  useEffect(() => {
    let cancelled = false;
    setInfo({ prev: null, next: null, position: null, total: null });
    if (from === null) return undefined;

    (async () => {
      try {
        const page = parseSearch(new URLSearchParams(from)).page;
        const current = await fetchPage(from, page);
        const index = current.ids.indexOf(postId);
        if (index === -1) return;
        const withPage = (p) =>
          toQueryString(
            { ...parseSearch(new URLSearchParams(from)), page: p },
            { withView: false },
          );
        const totalPages = Math.ceil(current.total / PAGE_SIZE);
        let prev = null;
        let next = null;
        if (index > 0) prev = { id: current.ids[index - 1], from };
        else if (page > 1) {
          const before = await fetchPage(from, page - 1);
          const id = before.ids[before.ids.length - 1];
          if (id) prev = { id, from: withPage(page - 1) };
        }
        if (index < current.ids.length - 1)
          next = { id: current.ids[index + 1], from };
        else if (page < totalPages) {
          const after = await fetchPage(from, page + 1);
          if (after.ids[0])
            next = { id: after.ids[0], from: withPage(page + 1) };
        }
        if (!cancelled)
          setInfo({
            prev,
            next,
            position: (page - 1) * PAGE_SIZE + index + 1,
            total: current.total,
          });
      } catch (err) {
        console.error("Could not find neighbouring posts:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [postId, from]);

  return info;
}
