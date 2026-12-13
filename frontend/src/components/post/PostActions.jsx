import { ChevronIcon, CheckIcon } from "../common/icons";
import { formatDate } from "../../utils/format";

const secondary =
  "inline-flex items-center justify-center gap-1 px-3 min-h-[44px] rounded-lg text-sm font-medium bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100 hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed";
const save =
  "inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-lg font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed";
const primary =
  "inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-lg font-semibold bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed";

/** Previous / "12 of 340" / next, in the heading of the post page (wide screens). */
export function PostNav({ nav, onPrev, onNext }) {
  if (!nav) return null;
  return (
    <div className="hidden lg:flex items-center gap-2">
      <button
        type="button"
        className={secondary}
        onClick={onPrev}
        disabled={!nav.prev}
        aria-label="Previous post"
        title="Previous post (left arrow)"
      >
        <ChevronIcon dir="left" className="w-5 h-5" />
        Prev
      </button>
      {nav.position && (
        <span className="text-sm text-gray-600 dark:text-gray-400 px-1 tabular-nums">
          {nav.position.toLocaleString()} of {nav.total?.toLocaleString()}
        </span>
      )}
      <button
        type="button"
        className={secondary}
        onClick={onNext}
        disabled={!nav.next}
        aria-label="Next post"
        title="Next post (right arrow)"
      >
        Next
        <ChevronIcon dir="right" className="w-5 h-5" />
      </button>
      <span className="hidden xl:inline text-xs text-gray-600 dark:text-gray-400">
        or use{" "}
        <kbd className="font-sans px-1 rounded bg-gray-200 dark:bg-gray-700">
          ←
        </kbd>{" "}
        <kbd className="font-sans px-1 rounded bg-gray-200 dark:bg-gray-700">
          →
        </kbd>
      </span>
    </div>
  );
}

/**
 * The review controls of the post page.
 *  - variant "panel": top of the tags panel, in edit mode: "Looks right", skip, un-review.
 *  - variant "bar": previous / next, pinned to the bottom of the screen on narrow ones.
 *
 * @param {object} nav - {prev, next, position, total} from usePostNeighbors, null in queue mode
 */
export default function PostActions({
  variant,
  post,
  keepCount,
  nav,
  queue,
  progress,
  saving,
  editing,
  onPrev,
  onNext,
  onLooksRight,
  onSkip,
  onUnreview,
  dirtyCount = 0,
  onSave,
  onDiscard,
  readOnly = false,
}) {
  const reviewed = !!post.reviewed;

  if (variant === "bar") {
    if (!nav) return null;
    return (
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-gray-900/95 backdrop-blur border-t border-gray-200 dark:border-gray-700 px-3 py-2 flex items-center gap-2">
        <button
          type="button"
          className={secondary}
          onClick={onPrev}
          disabled={!nav.prev}
          aria-label="Previous post"
        >
          <ChevronIcon dir="left" className="w-5 h-5" />
        </button>
        <span className="flex-1 text-center text-sm text-gray-600 dark:text-gray-400 tabular-nums">
          {nav.position &&
            `${nav.position.toLocaleString()} of ${nav.total?.toLocaleString()}`}
        </span>
        <button
          type="button"
          className={secondary}
          onClick={onNext}
          disabled={!nav.next}
          aria-label="Next post"
        >
          <ChevronIcon dir="right" className="w-5 h-5" />
        </button>
      </div>
    );
  }

  if (!editing || readOnly) return null;
  return (
    <div className="sticky top-0 z-10 pb-3 mb-3 bg-gray-100 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
      {progress && (
        <div className="text-sm text-gray-600 dark:text-gray-400 mb-2">
          <span className="font-semibold">
            {progress.reviewed.toLocaleString()}
          </span>{" "}
          of {progress.total.toLocaleString()} reviewed
        </div>
      )}
      {dirtyCount > 0 && (
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <button
            type="button"
            className={save}
            onClick={onSave}
            disabled={saving}
          >
            Save {dirtyCount} change{dirtyCount === 1 ? "" : "s"}
          </button>
          <button type="button" className={secondary} onClick={onDiscard}>
            Discard
          </button>
        </div>
      )}
      <div className="flex items-center gap-2 flex-wrap">
        {reviewed ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-green-800 dark:text-green-400 font-medium">
              <CheckIcon /> Reviewed
              {post.reviewed_at && (
                <span className="text-xs font-normal text-gray-600 dark:text-gray-400">
                  {formatDate(post.reviewed_at)}
                </span>
              )}
            </span>
            <button type="button" className={secondary} onClick={onUnreview}>
              Not reviewed after all
            </button>
          </>
        ) : (
          <button
            type="button"
            className={primary}
            onClick={onLooksRight}
            disabled={saving}
          >
            <CheckIcon className="w-5 h-5" />
            Looks right
            {keepCount > 0 && (
              <span className="text-xs font-normal opacity-90">
                keep {keepCount}
              </span>
            )}
          </button>
        )}
        {queue && (
          <button type="button" className={secondary} onClick={onSkip}>
            Skip
          </button>
        )}
        {saving && (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            Saving…
          </span>
        )}
      </div>
    </div>
  );
}
