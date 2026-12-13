import { useState, useEffect, useCallback, useRef } from "react";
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
import PostActions, { PostNav } from "../components/post/PostActions";
import NamesEditor, { NameChips } from "../components/post/NamesEditor";
import TagGrid from "../components/post/TagGrid";
import {
  ExternalIcon,
  ChevronIcon,
  CheckIcon,
} from "../components/common/icons";
import { getSkipped, setSkipped } from "../utils/reviewQueue";

/**
 * One post, for looking at and for reviewing: all its images on the left, tags on the right, names and
 * previous / next in the heading. Nothing can be changed until "Edit" is pressed (the review queue
 * starts in edit mode).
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
  const [editing, setEditing] = useState(queue);
  const keepEditing = useRef(false);
  const { post } = review;

  useEffect(() => {
    setMobileTab("images");
    setEditing(queue || keepEditing.current);
    keepEditing.current = false;
    window.scrollTo(0, 0);
  }, [postId, queue]);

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
    keepEditing.current = queue || !!neighbors.next;
    if (queue) goNextUnreviewed();
    else if (neighbors.next) goTo(neighbors.next);
  };

  const skip = () => {
    keepEditing.current = queue || !!neighbors.next;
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
    editing,
    onPrev: () => goTo(neighbors.prev),
    onNext: () => goTo(neighbors.next),
    onLooksRight: looksRight,
    onSkip: skip,
    onUnreview: review.unreview,
    readOnly: isGuest,
  };

  return (
    <div className="pb-24 lg:pb-0">
      <div className="mb-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link
            to={queue ? "/review" : backHref}
            className="inline-flex items-center text-sm text-blue-700 dark:text-blue-400 hover:underline"
          >
            <ChevronIcon dir="left" className="w-4 h-4" />{" "}
            {queue ? "Review" : from !== null ? "Search results" : "Search"}
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <PostNav
              nav={nav}
              onPrev={() => goTo(neighbors.prev)}
              onNext={() => goTo(neighbors.next)}
            />
            {!isGuest && (
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                aria-pressed={editing}
                className={`inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-lg text-sm font-semibold ${
                  editing
                    ? "bg-slate-700 text-white hover:bg-slate-800 dark:bg-slate-600"
                    : "bg-blue-600 text-white hover:bg-blue-700"
                }`}
              >
                {editing ? (
                  <>
                    <CheckIcon className="w-4 h-4" /> Done editing
                  </>
                ) : (
                  "Edit tags"
                )}
              </button>
            )}
          </div>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-gray-900 dark:text-gray-100 min-w-0">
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
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <NameChips post={post} />
          {post.timestamp && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {new Date(post.timestamp).toLocaleDateString()}
            </span>
          )}
          {post.reviewed && (
            <span className="inline-flex items-center gap-1 text-sm text-green-700 dark:text-green-400">
              <CheckIcon className="w-4 h-4" /> Reviewed
            </span>
          )}
          {from === null && !queue && !isGuest && (
            <Link
              to="/review"
              className="text-sm text-blue-700 dark:text-blue-400 hover:underline"
            >
              Review queue →
            </Link>
          )}
        </div>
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
          Tags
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
            <div className="columns-2 sm:columns-3 gap-2">
              {images.map((url, i) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-gray-200 dark:bg-gray-700 rounded overflow-hidden mb-2 break-inside-avoid"
                >
                  <img
                    src={url}
                    alt={`${post.title}, image ${i + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto block hover:opacity-90"
                  />
                </a>
              ))}
            </div>
          )}
        </section>

        <aside
          key={postId}
          aria-label="Tags"
          className={`${mobileTab === "review" ? "" : "hidden"} lg:block lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1`}
        >
          <PostActions variant="panel" {...actionProps} />
          {editing && !isGuest && (
            <NamesEditor
              post={post}
              suggestions={review.suggestions}
              hints={review.hints}
              onAdd={review.addName}
              onRemove={review.removeName}
              disabled={false}
              readOnly={false}
            />
          )}
          <TagGrid
            tags={review.tags}
            groups={review.groups}
            reviewed={!!post.reviewed}
            onToggle={review.toggleTag}
            onAdd={review.addTag}
            disabled={false}
            readOnly={isGuest || !editing}
          />
        </aside>
      </div>

      <PostActions variant="bar" {...actionProps} />
    </div>
  );
}
