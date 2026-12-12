import { useState } from "react";
import PostReviewPanel from "../posts/PostReviewPanel";
import TagChips from "../posts/TagChips";

/**
 * PostCardV2 component - one post in the search results.
 *
 * Shows characters, series and tags (confirmed first, then the tagger's most distinctive guesses);
 * tapping the metadata opens the panel to fix them and to mark the post reviewed.
 *
 * @param {object} post - Post object with title, characters, series, tag_items, tag_total, reviewed, thumbnail_urls, timestamp, etc.
 * @param {function} onEditSuccess - Called with (message, newState) after a change is saved
 * @param {function} onThumbnailClick - Callback when thumbnail is clicked (opens modal)
 */
export default function PostCardV2({ post, onEditSuccess, onThumbnailClick }) {
  const [showingEdit, setShowingEdit] = useState(false);

  const additionalImageCount =
    post.thumbnail_urls?.length > 1 ? post.thumbnail_urls.length - 1 : 0;

  const handleUpdate = (state) => {
    if (onEditSuccess) onEditSuccess("Saved", state);
  };

  return (
    <div className="bg-white rounded-lg overflow-hidden flex flex-col">
      {/* Thumbnail */}
      <div
        className="relative aspect-square cursor-pointer group"
        onClick={onThumbnailClick}
      >
        {post.thumbnail_urls?.[0] ? (
          <>
            <img
              src={post.thumbnail_urls[0]}
              alt={post.title}
              loading="lazy"
              className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
            />
            {additionalImageCount > 0 && (
              <div className="absolute top-2 right-2 bg-black bg-opacity-75 text-white px-2 py-1 rounded text-sm font-semibold">
                +{additionalImageCount}
              </div>
            )}
          </>
        ) : (
          <div className="w-full h-full bg-gray-200 flex items-center justify-center">
            <span className="text-gray-400 text-sm">No preview</span>
          </div>
        )}
        {post.reviewed && (
          <div
            className="absolute top-2 left-2 bg-green-600 text-white px-2 py-0.5 rounded text-xs font-semibold"
            title="A person has checked this post's tags, characters and series"
          >
            ✓ reviewed
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-3 flex-1 flex flex-col">
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-semibold text-base text-gray-900 line-clamp-2 flex-1">
            {post.title}
          </h3>
          {post.timestamp && (
            <span className="text-xs text-gray-500 ml-2 whitespace-nowrap">
              {new Date(post.timestamp).toLocaleDateString()}
            </span>
          )}
        </div>

        {!showingEdit ? (
          <div
            className="flex-1 cursor-pointer hover:bg-gray-50 transition-colors p-2 -m-2 rounded"
            onClick={() => setShowingEdit(true)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowingEdit(true);
              }
            }}
            aria-label="Click to edit this post"
          >
            <div className="flex flex-wrap gap-1 text-sm">
              {post.characters?.map((char) => (
                <span
                  key={`char-${char}`}
                  className="px-2 py-0.5 rounded text-xs"
                  style={{
                    backgroundColor: "hsl(0deg 75% 36%)",
                    color: "#ffffff",
                  }}
                >
                  {char}
                </span>
              ))}
              {post.series?.map((s) => (
                <span
                  key={`series-${s}`}
                  className="px-2 py-0.5 rounded text-xs"
                  style={{
                    backgroundColor: "hsl(19deg 33% 90%)",
                    color: "hsl(19deg 33% 20%)",
                  }}
                >
                  {s}
                </span>
              ))}
              <TagChips
                postId={post.id}
                items={post.tag_items || []}
                total={post.tag_total || 0}
              />
            </div>
          </div>
        ) : (
          <div className="flex-1">
            <PostReviewPanel post={post} onUpdate={handleUpdate} />
          </div>
        )}

        {/* Actions */}
        <div className="mt-2 pt-2 border-t border-gray-100 flex gap-2 justify-between items-center">
          <a
            href={post.patreon_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-blue-600 hover:text-blue-800 text-sm font-medium min-h-[44px] flex items-center"
          >
            View on Patreon →
          </a>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowingEdit(!showingEdit);
            }}
            className="px-2 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 text-xs font-medium min-h-[44px]"
          >
            {showingEdit ? "Done" : post.reviewed ? "Edit" : "Review"}
          </button>
        </div>
      </div>
    </div>
  );
}
