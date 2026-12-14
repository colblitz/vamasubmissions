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
import JustifiedGallery from "../components/post/JustifiedGallery";
import {
  ExternalIcon,
  ChevronIcon,
  CheckIcon,
  CloseIcon,
} from "../components/common/icons";
import { getSkipped, setSkipped } from "../utils/reviewQueue";
import { formatDate } from "../utils/format";
import usePageTitle from "../hooks/usePageTitle";
import Alert from "../components/ui/Alert";
import Spinner from "../components/ui/Spinner";
import { useConfirm } from "../components/ui/confirmContext";

/**
 * One post, for looking at and for reviewing: its images in justified rows, names and previous / next
 * in the heading, and the tags in a panel that slides in from the right (a drawer on narrow screens).
 * Nothing can be changed until "Edit tags" is pressed (the review queue starts in edit mode).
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
  const [panel, setPanel] = useState(queue);
  const [progress, setProgress] = useState(null);
  const [editing, setEditing] = useState(queue);
  const keepEditing = useRef(false);
  const { post } = review;
  const confirm = useConfirm();

  useEffect(() => {
    setEditing(queue || keepEditing.current);
    if (queue || keepEditing.current) setPanel(true);
    keepEditing.current = false;
    window.scrollTo(0, 0);
  }, [postId, queue]);

  usePageTitle(post?.title);

  useEffect(() => {
    if (!queue || isGuest) return;
    api
      .get("/api/review/progress")
      .then((r) => setProgress(r.data))
      .catch(() => {});
  }, [queue, postId, isGuest]);

  const dirty = review.dirtyCount;
  const goToRaw = useCallback(
    (n) => n && navigate(`/post/${n.id}?from=${encodeURIComponent(n.from)}`),
    [navigate],
  );
  const confirmDiscard = useCallback(
    async () =>
      dirty === 0 ||
      (await confirm({
        title: "Discard your changes?",
        message: `${dirty} unsaved tag change${dirty === 1 ? "" : "s"} will be lost.`,
        confirmLabel: "Discard",
        cancelLabel: "Keep editing",
        danger: true,
      })),
    [dirty, confirm],
  );
  const goTo = useCallback(
    async (n) => {
      if (n && (await confirmDiscard())) goToRaw(n);
    },
    [goToRaw, confirmDiscard],
  );

  const leaveEditing = useCallback(async () => {
    if (!(await confirmDiscard())) return false;
    review.discard();
    setEditing(false);
    return true;
  }, [confirmDiscard, review]);
  const closePanel = useCallback(async () => {
    if (await leaveEditing()) setPanel(false);
  }, [leaveEditing]);
  const togglePanel = useCallback(() => {
    if (panel) closePanel();
    else setPanel(true);
  }, [panel, closePanel]);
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
    else if (neighbors.next) goToRaw(neighbors.next);
  };

  const skip = async () => {
    if (!(await confirmDiscard())) return;
    keepEditing.current = queue || !!neighbors.next;
    if (queue) {
      setSkipped([...getSkipped(), postId]);
      goNextUnreviewed();
    } else if (neighbors.next) goToRaw(neighbors.next);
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
      else if (e.key === "t" || e.key === "T") togglePanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav, goTo, togglePanel]);

  if (review.notFound) {
    return (
      <div className="text-center py-20 text-gray-700 dark:text-gray-300">
        <h1 className="text-xl font-semibold mb-2">Post not found</h1>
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
    return review.error ? (
      <Alert tone="error" className="my-12 max-w-xl mx-auto">
        {review.error}
      </Alert>
    ) : (
      <Spinner label="Loading the post" />
    );
  }

  const keepCount = post.reviewed
    ? 0
    : review.tags.likely.filter((t) => review.draft[t.id] !== false).length;
  const backHref = from !== null ? `/search?${from}` : "/search";
  const images = post.images || [];
  const toggleBtn =
    "inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-lg text-sm font-semibold";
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
    dirtyCount: review.dirtyCount,
    onSave: review.saveTags,
    onDiscard: review.discard,
    readOnly: isGuest,
  };

  return (
    <div className={nav ? "pb-20 lg:pb-0" : ""}>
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
            <button
              type="button"
              onClick={togglePanel}
              aria-pressed={panel}
              aria-keyshortcuts="t"
              title="Show or hide the tags (T)"
              className={`${toggleBtn} ${
                panel
                  ? "bg-slate-700 text-white hover:bg-slate-800 dark:bg-slate-600"
                  : "bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100 hover:bg-gray-300 dark:hover:bg-gray-600"
              }`}
            >
              Tags
              <kbd className="hidden xl:inline font-sans text-xs px-1 rounded bg-black/10 dark:bg-white/10">
                T
              </kbd>
            </button>
            {!isGuest && (
              <button
                type="button"
                onClick={() => {
                  if (editing) leaveEditing();
                  else {
                    setEditing(true);
                    setPanel(true);
                  }
                }}
                aria-pressed={editing}
                className={`${toggleBtn} ${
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
        <h1 className="mt-2 text-xl font-bold text-gray-900 dark:text-gray-100 min-w-0">
          {post.title}
        </h1>
        <a
          href={post.patreon_url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-semibold border border-blue-600 text-blue-700 hover:bg-blue-600 hover:text-white dark:border-blue-400 dark:text-blue-300 dark:hover:bg-blue-500 dark:hover:text-white transition-colors"
        >
          Open in Patreon <ExternalIcon className="w-4 h-4" />
        </a>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <NameChips post={post} />
          {post.timestamp && (
            <span className="text-xs text-gray-600 dark:text-gray-400">
              {formatDate(post.timestamp)}
            </span>
          )}
          {post.reviewed && (
            <span className="inline-flex items-center gap-1 text-sm text-green-800 dark:text-green-400">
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

      <Alert tone="error" className="mb-4" onDismiss={review.dismissError}>
        {review.error}
      </Alert>

      <div className="flex items-start">
        <section className="flex-1 min-w-0" aria-label="Images">
          {images.length === 0 ? (
            <p className="text-gray-600 dark:text-gray-400">
              No preview images.
            </p>
          ) : (
            <JustifiedGallery images={images} alt={post.title} />
          )}
        </section>

        {panel && (
          <button
            type="button"
            aria-label="Close tags"
            onClick={closePanel}
            className="lg:hidden fixed inset-0 z-30 bg-black/40"
          />
        )}
        <aside
          key={postId}
          aria-label="Tags"
          aria-hidden={!panel}
          className={`fixed inset-y-0 right-0 z-40 w-full max-w-sm bg-gray-100 dark:bg-gray-900 shadow-xl transition-[transform,width,visibility] duration-200 lg:z-auto lg:overflow-hidden lg:max-w-none lg:shadow-none lg:translate-x-0 lg:sticky lg:top-4 lg:shrink-0 lg:self-start ${
            panel
              ? "translate-x-0 lg:w-[420px]"
              : "translate-x-full invisible lg:w-0"
          }`}
        >
          <div className="h-full overflow-y-auto p-4 lg:p-0 lg:pl-4 lg:w-[420px] lg:max-h-[calc(100vh-2rem)]">
            <div className="flex items-center justify-between mb-2 lg:hidden">
              <span className="text-sm font-semibold">Tags</span>
              <button
                type="button"
                onClick={closePanel}
                aria-label="Close tags"
                className="p-2 -m-2"
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>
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
              draft={review.draft}
              extra={review.extra}
              onToggle={review.toggleTag}
              onToggleExtra={review.removeExtra}
              onAdd={review.addTag}
              disabled={false}
              readOnly={isGuest || !editing}
            />
          </div>
        </aside>
      </div>

      <PostActions variant="bar" {...actionProps} />
    </div>
  );
}
