import { useReducer } from "react";

// Sizes the API did not send are learned from the image itself once it has loaded.
const learned = new Map();
const GUESS = 1; // nearly all thumbnails are square

const ratioOf = (image) => {
  if (image.size) return image.size[0] / image.size[1];
  return learned.get(image.url) ?? GUESS;
};

/**
 * Images in justified rows: every row is filled edge to edge, every image keeps its aspect ratio
 * (so row heights differ a little). Each item's flex-basis and flex-grow are proportional to its
 * aspect ratio, which gives all items in a row the same height. The trailing spacer soaks up the
 * free space of the last row so that row is not stretched.
 *
 * The rows are laid out from the sizes the API sends, so nothing moves while the images load (a post can
 * have well over a hundred, and they load lazily as they are scrolled to).
 *
 * @param {Array<{url: string, size: [number, number]|null}>} images
 */
export default function JustifiedGallery({ images, alt }) {
  const [, update] = useReducer((n) => n + 1, 0);
  const single = images.length === 1;

  const onLoad = (image, e) => {
    if (image.size) return;
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    if (!w || !h || learned.get(image.url) === w / h) return;
    learned.set(image.url, w / h);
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
      {images.map((image, i) => {
        const r = ratioOf(image);
        return (
          <div
            key={image.url}
            className="mb-2 rounded overflow-hidden bg-gray-200 dark:bg-gray-700"
            style={{
              flexGrow: r * 100,
              flexBasis: `calc(var(--row-h) * ${r})`,
              aspectRatio: r,
            }}
          >
            <img
              src={image.url}
              alt={`${alt}, image ${i + 1}`}
              width={image.size?.[0]}
              height={image.size?.[1]}
              loading={i < 6 ? "eager" : "lazy"}
              decoding="async"
              onLoad={(e) => onLoad(image, e)}
              className="w-full h-full object-cover block"
            />
          </div>
        );
      })}
      <span aria-hidden="true" className="grow-[1000] basis-0 h-0" />
    </div>
  );
}
