import { useReducer } from "react";

// The API sends bare URLs, so each image reports its own proportions once it has loaded.
const ratios = new Map();
const GUESS = 3 / 4;

/**
 * Images in justified rows: every row is filled edge to edge, every image keeps its aspect ratio
 * (so row heights differ a little). Each item's flex-basis and flex-grow are proportional to its
 * aspect ratio, which gives all items in a row the same height. The trailing spacer soaks up the
 * free space of the last row so that row is not stretched.
 */
export default function JustifiedGallery({ urls, alt }) {
  const [, update] = useReducer((n) => n + 1, 0);
  const single = urls.length === 1;

  const onLoad = (url, e) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    if (!w || !h || ratios.get(url) === w / h) return;
    ratios.set(url, w / h);
    update();
  };

  return (
    <div
      className={`flex flex-wrap items-start gap-x-2 ${
        single
          ? "[--row-h:min(70vh,640px)]"
          : "[--row-h:170px] sm:[--row-h:230px] xl:[--row-h:300px]"
      }`}
    >
      {urls.map((url, i) => {
        const r = ratios.get(url) ?? GUESS;
        return (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="block mb-2 rounded overflow-hidden bg-gray-200 dark:bg-gray-700"
            style={{
              flexGrow: r * 100,
              flexBasis: `calc(var(--row-h) * ${r})`,
              aspectRatio: r,
            }}
          >
            <img
              src={url}
              alt={`${alt}, image ${i + 1}`}
              decoding="async"
              onLoad={(e) => onLoad(url, e)}
              className="w-full h-full object-cover block hover:opacity-90"
            />
          </a>
        );
      })}
      <span aria-hidden="true" className="grow-[1000] basis-0 h-0" />
    </div>
  );
}
