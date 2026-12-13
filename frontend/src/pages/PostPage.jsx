import { useState, useEffect, useCallback } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../hooks/useAuth";
import usePostReview from "../hooks/usePostReview";
import usePostNeighbors from "../hooks/usePostNeighbors";
import PostActions from "../components/post/PostActions";
import NamesEditor from "../components/post/NamesEditor";
import TagGrid from "../components/post/TagGrid";
import { ExternalIcon, ChevronIcon } from "../components/common/icons";
import { getSkipped, setSkipped } from "../utils/reviewQueue";

/**
 * One post, for looking at and for reviewing: all its images on the left, names and tags on the right.
 *
 * Opened from the search results (/post/:id?from=<the search>) it steps through those results with
 * the arrow keys; opened from the Review queue (?queue=1) it moves on to the next post nobody has reviewed.
 */
export default function PostPage() {
  const postId = Number(useParams().id);
  const { isGuest } = useAuth();
  const [sp] = useSearchParams();
  const from = sp.get("from");
  const queue = !isGuest && sp.get("queue") === "1";
  const navigate = useNavigate();

  const review = usePostReview(postId);
  const neighbors = usePostNeighbors(postId, queue ? null : from);
  const nav = from !== null && !queue ? neighbors : null;
  const [mobileTab, setMobileTab] = useState("images");
  const [progress, setProgress] = useState(null);
  const { post } = review;

  useEffect(() => {
    setMobileTab("images");
    window.scrollTo(0, 0);
  }, [postId]);

  useEffect(() => {
    if (post?.title) document.title = `${post.title} · VAMA Posts`;
    return () => {
      document.title = "VAMA Posts";
    };
  }, [post?.title]);

  useEffect(() => {
    if (!queue || isGuest) return;
    api
      .get("/api/review/progress")
      .then((r) => setProgress(r.data))
      .catch(() => {});
  }, [queue, postId, isGuest]);

  const goTo = useCallback(
    (n) => n && navigate(`/post/${n.id}?from=${encodeURIComponent(n.from)}`),
    [navigate],
  );

  const goNextUnreviewed = useCallback(async () => {
    try {
      const { data } = await api.get("/api/review/next", {
        params: { skip: getSkipped().join(",") },
      });
      if (data.post) navigate(`/post/${data.post.id}?queue=1`);
      else navigate("/review");
    } catch {
      navigate("/review");
    }
  }, [navigate]);

  const looksRight = async () => {
    const ok = await review.markReviewed();
    if (!ok) return;
    if (queue) goNextUnreviewed();
    else if (neighbors.next) goTo(neighbors.next);
  };

  const skip = () => {
    if (queue) {
      setSkipped([...getSkipped(), postId]);
      goNextUnreviewed();
    } else if (neighbors.next) goTo(neighbors.next);
  };

  useEffect(() => {
    const onKey = (e) => {
      const el = e.target;
      if (
        el.closest?.("input, textarea, select, [contenteditable]") ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      if (e.key === "ArrowLeft" && nav?.prev) goTo(nav.prev);
      else if (e.key === "ArrowRight" && nav?.next) goTo(nav.next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav, goTo]);

  if (review.notFound) {
    return (
      <div className="text-center py-20 text-gray-700 dark:text-gray-300">
        <p className="mb-4">That post doesn't exist.</p>
        <Link
          to="/search"
          className="text-blue-700 dark:text-blue-400 hover:underline"
        >
          Back to search
        </Link>
      </div>
    );
  }

  if (review.loading || !post) {
    return (
      <div className="py-24 text-center" aria-busy="true">
        {review.error ? (
          <p className="text-red-700 dark:text-red-300">{review.error}</p>
        ) : (
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
        )}
      </div>
    );
  }

  const keepCount = post.reviewed ? 0 : review.tags.likely.length;
  const backHref = from !== null ? `/search?${from}` : "/search";
  const images = post.thumbnail_urls || [];
  const tabBtn = (name) =>
    `flex-1 min-h-[44px] text-sm font-medium border-b-2 ${
      mobileTab === name
        ? "border-blue-600 text-blue-700 dark:text-blue-400 dark:border-blue-400"
        : "border-transparent text-gray-600 dark:text-gray-400"
    }`;
  const actionProps = {
    post,
    keepCount,
    nav,
    queue,
    progress,
    saving: review.saving,
    onPrev: () => goTo(neighbors.prev),
    onNext: () => goTo(neighbors.next),
    onLooksRight: looksRight,
    onSkip: skip,
    onUnreview: review.unreview,
    readOnly: isGuest,
  };

  return (
    <div className="pb-24 lg:pb-0">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mb-4">
        {queue ? (
          <Link
            to="/review"
            className="inline-flex items-center text-sm text-blue-700 dark:text-blue-400 hover:underline"
          >
            <ChevronIcon dir="left" className="w-4 h-4" /> Review
          </Link>
        ) : (
          <Link
            to={backHref}
            className="inline-flex items-center text-sm text-blue-700 dark:text-blue-400 hover:underline"
          >
            <ChevronIcon dir="left" className="w-4 h-4" />{" "}
            {from !== null ? "Search results" : "Search"}
          </Link>
        )}
        <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100 min-w-0">
          <a
            href={post.patreon_url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open on Patreon"
            className="hover:text-blue-600 dark:hover:text-blue-400"
          >
            {post.title}
            <ExternalIcon className="inline-block w-4 h-4 ml-1.5 -mt-1 opacity-60" />
          </a>
        </h1>
        {post.timestamp && (
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {new Date(post.timestamp).toLocaleDateString()}
          </span>
        )}
        {from === null && !queue && !isGuest && (
          <Link
            to="/review"
            className="ml-auto text-sm text-blue-700 dark:text-blue-400 hover:underline"
          >
            Review queue →
          </Link>
        )}
      </div>

      {review.error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded mb-4"
        >
          <span>{review.error}</span>
          <button onClick={review.dismissError} className="underline shrink-0">
            dismiss
          </button>
        </div>
      )}

      <div
        className="lg:hidden flex border-b border-gray-200 dark:border-gray-700 mb-4"
        role="tablist"
      >
        <button
          role="tab"
          aria-selected={mobileTab === "images"}
          className={tabBtn("images")}
          onClick={() => setMobileTab("images")}
        >
          Images ({images.length})
        </button>
        <button
          role="tab"
          aria-selected={mobileTab === "review"}
          className={tabBtn("review")}
          onClick={() => setMobileTab("review")}
        >
          Names and tags
        </button>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] gap-6 items-start">
        <section
          className={`${mobileTab === "images" ? "" : "hidden"} lg:block`}
          aria-label="Images"
        >
          <div className="hidden lg:block text-sm text-gray-600 dark:text-gray-400 mb-2">
            {images.length} image{images.length === 1 ? "" : "s"}
          </div>
          {images.length === 0 ? (
            <p className="text-gray-500">No preview images.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {images.map((url, i) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-gray-200 dark:bg-gray-700 rounded overflow-hidden aspect-[3/4]"
                >
                  <img
                    src={url}
                    alt={`${post.title}, image ${i + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover hover:opacity-90"
                  />
                </a>
              ))}
            </div>
          )}
        </section>

        <aside
          key={postId}
          aria-label="Names and tags"
          className={`${mobileTab === "review" ? "" : "hidden"} lg:block lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1`}
        >
          <PostActions variant="panel" {...actionProps} />
          <NamesEditor
            post={post}
            suggestions={review.suggestions}
            hints={review.hints}
            onAdd={review.addName}
            onRemove={review.removeName}
            disabled={false}
            readOnly={isGuest}
          />
          <TagGrid
            tags={review.tags}
            groups={review.groups}
            reviewed={!!post.reviewed}
            onToggle={review.toggleTag}
            onAdd={review.addTag}
            disabled={false}
            readOnly={isGuest}
          />
        </aside>
      </div>

      <PostActions variant="bar" {...actionProps} />
    </div>
  );
}
