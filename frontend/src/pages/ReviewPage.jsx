import { useState, useEffect, useCallback } from "react";
import api from "../services/api";
import PostReviewPanel from "../components/posts/PostReviewPanel";

/**
 * Review queue: one post at a time that nobody has reviewed yet. Check the tagger's tags, characters
 * and series, fix what is wrong, mark the post reviewed (or skip it) and move on.
 */
export default function ReviewPage() {
  const [item, setItem] = useState(null); // {post, tags, progress}
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [skipped, setSkipped] = useState([]);
  const [showAllImages, setShowAllImages] = useState(false);
  const [reviewedNow, setReviewedNow] = useState(0);

  const loadNext = useCallback(async (skipList) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/api/review/next", {
        params: { skip: skipList.join(",") },
      });
      setItem(data);
      setShowAllImages(false);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load the next post");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNext([]);
  }, [loadNext]);

  const skip = () => {
    const next = [...skipped, item.post.id];
    setSkipped(next);
    loadNext(next);
  };

  const onReviewed = () => {
    setReviewedNow((n) => n + 1);
    loadNext(skipped);
  };

  const progress = item?.progress;
  const post = item?.post;
  const images = post?.thumbnail_urls || [];
  const shownImages = showAllImages ? images : images.slice(0, 12);

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold text-gray-900">Review</h1>
        {progress && (
          <div className="text-sm text-gray-700">
            <span className="font-semibold">
              {(progress.reviewed + 0).toLocaleString()}
            </span>{" "}
            of {progress.total.toLocaleString()} posts reviewed
            {reviewedNow > 0 && ` · ${reviewedNow} by you this visit`}
            <div className="w-48 bg-gray-200 rounded-full h-2 mt-1 overflow-hidden">
              <div
                className="bg-green-600 h-2"
                style={{
                  width: `${progress.total ? (100 * progress.reviewed) / progress.total : 0}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {loading && !item ? (
        <div className="text-center py-16">
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      ) : !post ? (
        <div className="bg-white rounded-lg shadow p-10 text-center text-gray-700">
          {skipped.length > 0 ? (
            <>
              <p className="mb-4">
                No more posts apart from the ones you skipped.
              </p>
              <button
                onClick={() => {
                  setSkipped([]);
                  loadNext([]);
                }}
                className="px-4 py-3 bg-blue-600 text-white rounded hover:bg-blue-700 min-h-[44px]"
              >
                Show skipped posts again
              </button>
            </>
          ) : (
            <p>Every post has been reviewed. Thank you!</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3">
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                <h2 className="text-lg font-semibold text-gray-900">
                  {post.title}
                </h2>
                <span className="text-xs text-gray-500">
                  {post.timestamp &&
                    new Date(post.timestamp).toLocaleDateString()}{" "}
                  ·{" "}
                  <a
                    href={post.patreon_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline"
                  >
                    View on Patreon →
                  </a>
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {shownImages.map((url, i) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block aspect-square bg-gray-100 rounded overflow-hidden"
                  >
                    <img
                      src={url}
                      alt={`${post.title} ${i + 1}`}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </a>
                ))}
              </div>
              {images.length > 12 && (
                <button
                  onClick={() => setShowAllImages((v) => !v)}
                  className="mt-3 text-sm text-blue-700 hover:underline"
                >
                  {showAllImages
                    ? "show fewer"
                    : `show all ${images.length} images`}
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow p-4 lg:sticky lg:top-4">
              <PostReviewPanel
                key={post.id}
                post={{ ...post, reviewed: false }}
                onReviewed={onReviewed}
                startOpen
              />
              <div className="mt-3 pt-3 border-t border-gray-200">
                <button
                  onClick={skip}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 text-sm min-h-[40px]"
                >
                  Skip this post
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
