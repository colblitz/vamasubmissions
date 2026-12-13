import { Link } from "react-router-dom";
import { ExternalIcon } from "../common/icons";

export const CARD_TAGS = 8;

const CHAR_STYLE = { backgroundColor: "hsl(0deg 75% 36%)", color: "#ffffff" };
const SERIES_STYLE = {
  backgroundColor: "hsl(19deg 33% 90%)",
  color: "hsl(19deg 33% 20%)",
};

function Chip({ onClick, title, className = "", style, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      style={style}
      className={`max-w-full truncate px-2 py-0.5 rounded text-xs hover:brightness-110 hover:ring-2 hover:ring-blue-400/60 transition ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * One post in the search results.
 *
 * Image -> post page (where tags are reviewed). Title -> the Patreon post.
 * Characters and series are one row, tags another; clicking any of them adds it as a search filter.
 *
 * @param {object} post - {id, title, characters, series, tag_items, tag_total, reviewed, thumbnail_urls, timestamp, patreon_url}
 * @param {string} href - link to the post page (carries the search, for previous/next)
 * @param {function} onFilter - (kind, value) with kind "characters" | "series" | "tags"
 */
export default function PostCard({ post, href, onFilter }) {
  const extraImages =
    post.thumbnail_urls?.length > 1 ? post.thumbnail_urls.length - 1 : 0;
  const tags = (post.tag_items || []).slice(0, CARD_TAGS);
  const moreTags = Math.max((post.tag_total || 0) - tags.length, 0);
  const hasNames = post.characters?.length > 0 || post.series?.length > 0;

  return (
    <article className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden flex flex-row min-[480px]:flex-col ring-1 ring-gray-200 dark:ring-gray-700 shadow-sm hover:shadow-md transition-shadow">
      <Link
        to={href}
        className="relative block shrink-0 w-32 min-[480px]:w-full aspect-square bg-gray-200 dark:bg-gray-700 group"
        aria-label={`Open ${post.title}`}
      >
        {post.thumbnail_urls?.[0] ? (
          <img
            src={post.thumbnail_urls[0]}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-sm text-gray-500">
            No preview
          </span>
        )}
        {extraImages > 0 && (
          <span className="absolute top-2 right-2 bg-black/75 text-white px-2 py-0.5 rounded text-xs font-semibold">
            +{extraImages}
          </span>
        )}
        {post.reviewed && (
          <span
            className="absolute top-2 left-2 bg-green-600 text-white px-1.5 py-0.5 rounded text-xs font-semibold"
            title="A person has checked this post's tags, characters and series"
          >
            ✓<span className="hidden sm:inline"> reviewed</span>
          </span>
        )}
      </Link>

      <div className="p-3 flex-1 min-w-0 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <a
            href={post.patreon_url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open on Patreon"
            className="font-semibold leading-snug text-gray-900 dark:text-gray-100 hover:text-blue-600 dark:hover:text-blue-400 hover:underline line-clamp-2 min-w-0"
          >
            {post.title}
          </a>
          <span className="flex items-center gap-1.5 shrink-0 pt-0.5 text-gray-500 dark:text-gray-400">
            {post.timestamp && (
              <time
                dateTime={post.timestamp}
                className="text-xs whitespace-nowrap"
              >
                {new Date(post.timestamp).toLocaleDateString()}
              </time>
            )}
            <a
              href={post.patreon_url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open on Patreon"
              aria-label="Open on Patreon"
              className="p-1 -m-1 rounded hover:text-blue-600 dark:hover:text-blue-400"
            >
              <ExternalIcon />
            </a>
          </span>
        </div>

        {hasNames && (
          <div className="flex flex-wrap gap-1">
            {post.characters.map((c) => (
              <Chip
                key={`c-${c}`}
                style={CHAR_STYLE}
                title={`Search character: ${c}`}
                onClick={() => onFilter("characters", c)}
              >
                {c}
              </Chip>
            ))}
            {post.series.map((s) => (
              <Chip
                key={`s-${s}`}
                style={SERIES_STYLE}
                title={`Search series: ${s}`}
                onClick={() => onFilter("series", s)}
              >
                {s}
              </Chip>
            ))}
          </div>
        )}

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tags.map((t) => (
              <Chip
                key={t.label}
                title={
                  t.state === "confirmed"
                    ? `Tag: ${t.label}`
                    : `Suggested by the tagger: ${t.label}`
                }
                onClick={() => onFilter("tags", t.label)}
                className={
                  t.state === "confirmed"
                    ? "bg-slate-700 text-white dark:bg-slate-600"
                    : "bg-white dark:bg-gray-800 text-slate-600 dark:text-slate-300 border border-dashed border-slate-400 dark:border-slate-500"
                }
              >
                {t.label}
              </Chip>
            ))}
            {moreTags > 0 && (
              <Link
                to={href}
                className="px-2 py-0.5 rounded text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600"
                title="See all tags on the post page"
              >
                +{moreTags}
              </Link>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
