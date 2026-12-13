import { ChevronIcon, CheckIcon } from "../common/icons";

const secondary =
  "inline-flex items-center justify-center gap-1 px-3 min-h-[44px] rounded-lg text-sm font-medium bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100 hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed";
const primary =
  "inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-lg font-semibold bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed";

/**
 * The review controls of the post page: previous / next, "Looks right", skip, un-review.
 * Rendered twice: pinned to the top of the side panel on wide screens, and as a bar at the
 * bottom of the screen on narrow ones.
 *
 * @param {"panel"|"bar"} variant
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
  onPrev,
  onNext,
  onLooksRight,
  onSkip,
  onUnreview,
  readOnly = false,
}) {
  const reviewed = !!post.reviewed;
  const wide = variant === "panel";

  const prev = nav && (
    <button
      type="button"
      className={secondary}
      onClick={onPrev}
      disabled={!nav.prev}
      aria-label="Previous post"
      title="Previous post (left arrow)"
    >
      <ChevronIcon dir="left" className="w-5 h-5" />
      {wide && "Prev"}
    </button>
  );
  const next = nav && (
    <button
      type="button"
      className={secondary}
      onClick={onNext}
      disabled={!nav.next}
      aria-label="Next post"
      title="Next post (right arrow)"
    >
      {wide && "Next"}
      <ChevronIcon dir="right" className="w-5 h-5" />
    </button>
  );
  const skip = queue && !readOnly && (
    <button type="button" className={secondary} onClick={onSkip}>
      Skip
    </button>
  );

  const main = reviewed ? (
    <span className="inline-flex items-center gap-1.5 text-green-700 dark:text-green-400 font-medium">
      <CheckIcon /> Reviewed
      {post.reviewed_at && (
        <span className="text-xs font-normal text-gray-500 dark:text-gray-400">
          {new Date(post.reviewed_at).toLocaleDateString()}
        </span>
      )}
    </span>
  ) : readOnly ? null : (
    <button
      type="button"
      className={`${primary} ${wide ? "" : "flex-1"}`}
      onClick={onLooksRight}
      disabled={saving}
    >
      <CheckIcon className="w-5 h-5" />
      Looks right
      {wide && keepCount > 0 && (
        <span className="text-xs font-normal opacity-90">keep {keepCount}</span>
      )}
    </button>
  );

  if (!wide) {
    return (
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-gray-900/95 backdrop-blur border-t border-gray-200 dark:border-gray-700 px-3 py-2 flex items-center gap-2">
        {prev}
        {skip}
        <div className="flex-1 flex justify-center">{main}</div>
        {reviewed && !readOnly && (
          <button type="button" className={secondary} onClick={onUnreview}>
            Undo
          </button>
        )}
        {next}
      </div>
    );
  }

  return (
    <div className="hidden lg:block sticky top-0 z-10 -mx-1 px-1 pb-3 mb-3 bg-gray-100 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
      <div className="flex items-center gap-2 flex-wrap">
        {prev}
        {nav?.position && (
          <span className="text-sm text-gray-600 dark:text-gray-400 px-1 tabular-nums">
            {nav.position.toLocaleString()} of {nav.total?.toLocaleString()}
          </span>
        )}
        {next}
        {progress && (
          <span className="ml-auto text-sm text-gray-600 dark:text-gray-400">
            <span className="font-semibold">
              {progress.reviewed.toLocaleString()}
            </span>{" "}
            of {progress.total.toLocaleString()} reviewed
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 flex-wrap mt-2">
        {main}
        {skip}
        {reviewed && !readOnly && (
          <button type="button" className={secondary} onClick={onUnreview}>
            Not reviewed after all
          </button>
        )}
        {saving && (
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Saving…
          </span>
        )}
      </div>
    </div>
  );
}
