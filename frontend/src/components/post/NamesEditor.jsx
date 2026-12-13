import Autocomplete from "../common/Autocomplete";
import { CloseIcon } from "../common/icons";

const STYLES = {
  characters: { backgroundColor: "hsl(0deg 75% 36%)", color: "#ffffff" },
  series: {
    backgroundColor: "hsl(19deg 33% 90%)",
    color: "hsl(19deg 33% 20%)",
  },
};

function NameBlock({
  kind,
  title,
  values,
  suggestions,
  hints,
  onAdd,
  onRemove,
  disabled,
  readOnly,
}) {
  return (
    <div className="min-w-0">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300 mb-1.5">
        {title}
      </h3>
      <div className="flex flex-wrap gap-1.5 mb-2 min-h-[28px]">
        {values.length === 0 && (
          <span className="text-sm text-gray-500 dark:text-gray-400">
            none yet
          </span>
        )}
        {values.map((v) => (
          <span
            key={v}
            style={STYLES[kind]}
            className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded text-sm max-w-full"
          >
            <span className="truncate">{v}</span>
            {readOnly ? (
              <span className="w-1" />
            ) : (
              <button
                type="button"
                onClick={() => onRemove(kind, v)}
                disabled={disabled}
                aria-label={`Remove ${v}`}
                className="p-1 rounded opacity-70 hover:opacity-100 hover:bg-black/10"
              >
                <CloseIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </span>
        ))}
      </div>
      {!readOnly && suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Suggested:
          </span>
          {suggestions.map((v) => (
            <button
              key={v}
              type="button"
              disabled={disabled}
              onClick={() => onAdd(kind, v)}
              title="Add this name to the post"
              className="px-2 py-1 rounded text-sm border border-dashed border-slate-400 dark:border-slate-500 text-slate-700 dark:text-slate-200 hover:bg-green-50 dark:hover:bg-green-900/30 disabled:opacity-50"
            >
              + {v}
            </button>
          ))}
        </div>
      )}
      {!readOnly && (
        <Autocomplete
          kind={kind}
          disabled={disabled}
          placeholder={
            kind === "characters" ? "Add a character…" : "Add a series…"
          }
          onPick={(v) => onAdd(kind, v)}
        />
      )}
      {!readOnly && hints?.length > 0 && (
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          The tagger sees: {hints.join(", ")}
        </p>
      )}
    </div>
  );
}

/** Characters and series of a post as plain chips (the heading of the post page). */
export function NameChips({ post }) {
  const chip = (kind, v) => (
    <span
      key={`${kind}-${v}`}
      style={STYLES[kind]}
      className="inline-block px-2.5 py-1 rounded text-sm max-w-full truncate"
    >
      {v}
    </span>
  );
  return (
    <>
      {(post.characters || []).map((v) => chip("characters", v))}
      {(post.series || []).map((v) => chip("series", v))}
    </>
  );
}

/** Characters and series of a post, side by side, with the controls to change them. */
export default function NamesEditor({
  post,
  suggestions,
  hints,
  onAdd,
  onRemove,
  disabled,
  readOnly = false,
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
      <NameBlock
        kind="characters"
        title="Characters"
        values={post.characters || []}
        suggestions={suggestions.characters}
        hints={hints}
        onAdd={onAdd}
        onRemove={onRemove}
        disabled={disabled}
        readOnly={readOnly}
      />
      <NameBlock
        kind="series"
        title="Series"
        values={post.series || []}
        suggestions={suggestions.series}
        onAdd={onAdd}
        onRemove={onRemove}
        disabled={disabled}
        readOnly={readOnly}
      />
    </div>
  );
}
