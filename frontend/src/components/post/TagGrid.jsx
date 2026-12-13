import { useState, useMemo } from "react";
import Autocomplete from "../common/Autocomplete";
import { CheckIcon } from "../common/icons";

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-1";
const CHIPS = "flex flex-wrap gap-1";

/** One tag as a checkbox row: [x] label  n.  Clicking toggles whether the post has the tag. */
function TagCell({
  item,
  tier,
  checked,
  changed = false,
  disabled,
  readOnly,
  onToggle,
}) {
  const confirmed = tier === "confirmed";
  const style = changed
    ? checked
      ? "bg-green-50 dark:bg-green-900/30 text-gray-900 dark:text-gray-100 border-green-600 hover:bg-green-100 dark:hover:bg-green-900/50"
      : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 line-through border-dashed border-gray-300 dark:border-gray-600 hover:bg-gray-200 dark:hover:bg-gray-700"
    : confirmed
      ? "bg-slate-700 text-white border-slate-700 dark:bg-slate-600 dark:border-slate-600"
      : checked
        ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border-dashed border-slate-400 dark:border-slate-500 hover:bg-slate-50 dark:hover:bg-gray-700"
        : tier === "rejected"
          ? "bg-gray-50 dark:bg-gray-900 text-gray-500 dark:text-gray-400 line-through border-transparent hover:bg-gray-100 dark:hover:bg-gray-800"
          : "bg-gray-50 dark:bg-gray-800/60 text-gray-600 dark:text-gray-300 border-transparent hover:bg-gray-100 dark:hover:bg-gray-700";
  const box = checked
    ? confirmed && !changed
      ? "bg-white text-slate-700 border-white"
      : "bg-green-600 text-white border-green-600"
    : "border-gray-400 dark:border-gray-500";
  const detail =
    item.score != null
      ? `best image ${item.score.toFixed(2)}, ${item.n7} image${item.n7 === 1 ? "" : "s"} at 0.7 or more, on ${item.n_posts} posts`
      : "";
  const action = readOnly
    ? ""
    : changed
      ? "Unsaved change. Click to undo"
      : checked
        ? "Click to remove"
        : "Click to add";
  if (readOnly) {
    return (
      <span
        title={`${item.label}${detail ? ` - ${detail}` : ""}`}
        className={`inline-block max-w-full truncate px-2 py-0.5 rounded-md border text-xs ${
          confirmed
            ? "bg-slate-700 text-white border-slate-700 dark:bg-slate-600 dark:border-slate-600"
            : "bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border-dashed border-slate-400 dark:border-slate-500"
        }`}
      >
        {item.label}
      </span>
    );
  }
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled || readOnly}
      onClick={() => onToggle(item, tier)}
      title={`${item.label}${detail ? ` - ${detail}` : ""}${action ? `. ${action}` : ""}`}
      className={`flex items-center gap-1.5 px-2 py-0.5 min-h-[30px] pointer-coarse:min-h-[44px] rounded-md border text-xs text-left transition-colors ${
        readOnly ? "cursor-default" : "disabled:opacity-60"
      } ${style}`}
    >
      <span
        className={`w-3.5 h-3.5 shrink-0 rounded border flex items-center justify-center ${box}`}
      >
        {checked && <CheckIcon className="w-2.5 h-2.5" />}
      </span>
      <span className="flex-1 min-w-0 leading-tight break-words line-clamp-2">
        {item.label}
      </span>
      {tier !== "confirmed" && item.n7 != null && (
        <span className="text-[11px] tabular-nums text-gray-600 dark:text-gray-400 shrink-0">
          {item.n7}
        </span>
      )}
    </button>
  );
}

function Section({
  title,
  hint,
  items,
  tier,
  stateOf,
  disabled,
  readOnly,
  onToggle,
  collapsible = false,
  forceOpen = false,
}) {
  const [open, setOpen] = useState(!collapsible);
  if (items.length === 0) return null;
  const shown = open || forceOpen;
  return (
    <section className="mb-4">
      <div className="flex items-baseline gap-2 mb-1.5">
        {collapsible ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={shown}
            className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white min-h-[32px]"
          >
            {shown ? "▾" : "▸"} {title} ({items.length})
          </button>
        ) : (
          <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">
            {title} ({items.length})
          </h3>
        )}
        {hint && shown && !readOnly && (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {hint}
          </span>
        )}
      </div>
      {shown && (
        <div className={readOnly ? CHIPS : GRID}>
          {items.map((item) => (
            <TagCell
              key={item.id}
              item={item}
              tier={tier}
              {...stateOf(item, tier)}
              disabled={disabled}
              readOnly={readOnly}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** What the three looks of a tag mean, for someone editing. */
function Legend() {
  const chip = "inline-block w-3 h-3 rounded-sm border align-[-1px] mr-1";
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 mb-3 text-xs text-gray-600 dark:text-gray-400">
      <li>
        <span
          className={`${chip} bg-slate-700 border-slate-700 dark:bg-slate-600 dark:border-slate-600`}
        />
        on the post
      </li>
      <li>
        <span
          className={`${chip} border-dashed border-slate-500 bg-white dark:bg-gray-800`}
        />
        suggested by the tagger
      </li>
      <li>
        <span
          className={`${chip} border-dashed border-green-600 bg-green-50 dark:bg-green-900/30`}
        />
        unsaved change
      </li>
    </ul>
  );
}

const MODE_KEY = "tagGridMode";
const readMode = () => {
  try {
    return localStorage.getItem(MODE_KEY) === "confidence"
      ? "confidence"
      : "meaning";
  } catch {
    return "meaning";
  }
};
const isChecked = (tier, reviewed) =>
  tier === "confirmed" || (tier === "likely" && !reviewed);

/** One semantic group (hair, clothing, ...): its tags in one block. "Other" starts collapsed. */
function GroupSection({
  group,
  entries,
  more,
  stateOf,
  disabled,
  readOnly,
  onToggle,
  forceOpen,
}) {
  const [open, setOpen] = useState(group.slug !== "other");
  const on = entries.filter((e) => stateOf(e.item, e.tier).checked).length;
  const shown = open || forceOpen;
  return (
    <section className="mb-4">
      <div className="flex items-baseline gap-2 mb-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={shown}
          className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white min-h-[32px]"
        >
          {shown ? "▾" : "▸"} {group.name} ({on})
        </button>
        {more > 0 && !readOnly && (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            + {more} less likely
          </span>
        )}
      </div>
      {shown && (
        <div className={readOnly ? CHIPS : GRID}>
          {entries.map(({ item, tier }) => (
            <TagCell
              key={`${tier}-${item.id}`}
              item={item}
              tier={tier}
              {...stateOf(item, tier)}
              disabled={disabled}
              readOnly={readOnly}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ModeSwitch({ mode, onChange }) {
  const btn = (value, label) => (
    <button
      type="button"
      role="radio"
      aria-checked={mode === value}
      onClick={() => onChange(value)}
      className={`px-3 py-1 text-xs font-medium min-h-[32px] ${
        mode === value
          ? "bg-slate-700 text-white dark:bg-slate-600"
          : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className="inline-flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
      Group by
      <div
        role="radiogroup"
        aria-label="Group tags by"
        className="inline-flex rounded-md overflow-hidden border border-gray-300 dark:border-gray-600"
      >
        {btn("meaning", "Meaning")}
        {btn("confidence", "Confidence")}
      </div>
    </div>
  );
}

/**
 * All of a post's tags in aligned columns. In edit mode a click only changes a draft: a tag switched off
 * stays where it is, greyed out and struck through; one switched on is outlined green; tags typed into
 * "Add a tag" that are in no list show under "New". Nothing is saved until the page's Save / Looks right.
 *  - "On this post": confirmed tags, plus (on a post nobody has reviewed) the tagger's likely ones.
 *  - "Less likely": the rest of the tagger's guesses.
 *  - "Removed": tags someone took off earlier.
 */
export default function TagGrid({
  tags,
  groups = [],
  reviewed,
  draft = {},
  extra = [],
  onToggle,
  onToggleExtra,
  onAdd,
  disabled,
  readOnly = false,
}) {
  // Whether a tag counts as on the post right now (saved state, with the unsaved clicks on top)
  const stateOf = (item, tier) => {
    const saved = isChecked(tier, reviewed);
    const checked = draft[item.id] ?? saved;
    return { checked, changed: checked !== saved };
  };
  const [filter, setFilter] = useState("");
  const q = filter.trim().toLowerCase();
  const [mode, setModeState] = useState(readMode);
  const [showGuesses, setShowGuesses] = useState(false);
  const setMode = (m) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      // storage unavailable: the choice only lasts for this page
    }
  };
  const meaning = mode === "meaning" && groups.length > 0;

  const sections = useMemo(() => {
    const keep = (list) =>
      q ? list.filter((t) => t.label.toLowerCase().includes(q)) : list;
    // A reviewed post only has its confirmed tags; what the tagger guessed on top moves down
    const on = reviewed
      ? { confirmed: keep(tags.confirmed), likely: [] }
      : { confirmed: keep(tags.confirmed), likely: keep(tags.likely) };
    const maybeLikely = reviewed && !readOnly ? keep(tags.likely) : [];
    return {
      on,
      maybeLikely,
      possible: readOnly ? [] : keep(tags.possible),
      rejected: readOnly ? [] : keep(tags.rejected),
    };
  }, [tags, reviewed, q, readOnly]);

  // Meaning view: every tag in its group, the ones on the post first, then (optionally) the tagger's other guesses
  const grouped = useMemo(() => {
    if (!meaning) return [];
    const mark = (list, tier) => list.map((item) => ({ item, tier }));
    const onList = [
      ...mark(sections.on.confirmed, "confirmed"),
      ...mark(sections.on.likely, "likely"),
    ];
    const guessList = [
      ...mark(sections.maybeLikely, "likely"),
      ...mark(sections.possible, "possible"),
      ...mark(sections.rejected, "rejected"),
    ];
    const open = showGuesses || !!q;
    const slugs = new Set(groups.map((g) => g.slug));
    const slugOf = (e) => (slugs.has(e.item.group) ? e.item.group : "other");
    return groups
      .map((g) => {
        const on = onList.filter((e) => slugOf(e) === g.slug);
        const guesses = guessList.filter((e) => slugOf(e) === g.slug);
        const picked = guesses.filter((e) => draft[e.item.id] === true);
        const entries = open ? [...on, ...guesses] : [...on, ...picked];
        return {
          group: g,
          entries,
          more: open ? 0 : guesses.length - picked.length,
        };
      })
      .filter((g) => g.entries.length > 0);
  }, [meaning, sections, groups, showGuesses, q, draft]);

  const onCount =
    ["confirmed", "likely", "possible", "rejected"].reduce(
      (n, tier) =>
        n + tags[tier].filter((t) => stateOf(t, tier).checked).length,
      0,
    ) + extra.length;
  const total =
    tags.confirmed.length +
    tags.likely.length +
    tags.possible.length +
    tags.rejected.length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          Tags{" "}
          <span className="font-normal text-gray-600 dark:text-gray-400">
            ({onCount} on this post)
          </span>
        </h2>
        {readOnly && !reviewed && tags.likely.length > 0 && (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            not reviewed yet: dashed tags are the tagger's suggestions
          </span>
        )}
        {total > 12 && (
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter tags…"
            aria-label="Filter tags"
            className="ml-auto w-44 px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 min-h-[36px]"
          />
        )}
      </div>

      {groups.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3">
          <ModeSwitch mode={mode} onChange={setMode} />
          {meaning && !readOnly && (
            <label className="inline-flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 min-h-[32px]">
              <input
                type="checkbox"
                checked={showGuesses || !!q}
                disabled={!!q}
                onChange={(e) => setShowGuesses(e.target.checked)}
              />
              Include less likely tags
            </label>
          )}
        </div>
      )}

      {!readOnly && <Legend />}

      {onCount === 0 && !q && (
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
          No tags on this post yet.
        </p>
      )}

      {extra.length > 0 && (
        <section className="mb-4">
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">
            New ({extra.length})
          </h3>
          <div className={GRID}>
            {extra.map((item) => (
              <TagCell
                key={item.id}
                item={item}
                tier="possible"
                checked
                changed
                disabled={disabled}
                readOnly={false}
                onToggle={onToggleExtra}
              />
            ))}
          </div>
        </section>
      )}

      {meaning ? (
        grouped.map(({ group, entries, more }) => (
          <GroupSection
            key={group.slug}
            group={group}
            entries={entries}
            more={more}
            stateOf={stateOf}
            disabled={disabled}
            readOnly={readOnly}
            onToggle={onToggle}
            forceOpen={!!q}
          />
        ))
      ) : (
        <>
          <Section
            title="Confirmed"
            items={sections.on.confirmed}
            tier="confirmed"
            stateOf={stateOf}
            disabled={disabled}
            readOnly={readOnly}
            onToggle={onToggle}
          />
          <Section
            title="Suggested by the tagger"
            hint="kept by “Looks right”; click one to take it off"
            items={sections.on.likely}
            tier="likely"
            stateOf={stateOf}
            disabled={disabled}
            readOnly={readOnly}
            onToggle={onToggle}
          />
          <Section
            title="Other tagger guesses"
            items={sections.maybeLikely}
            tier="likely"
            stateOf={stateOf}
            disabled={disabled}
            readOnly={readOnly}
            onToggle={onToggle}
            collapsible
            forceOpen={!!q}
          />
          <Section
            title="Less likely"
            hint="click to add"
            items={sections.possible}
            tier="possible"
            stateOf={stateOf}
            disabled={disabled}
            readOnly={readOnly}
            onToggle={onToggle}
            collapsible
            forceOpen={!!q}
          />
          <Section
            title="Removed"
            hint="click to bring back"
            items={sections.rejected}
            tier="rejected"
            stateOf={stateOf}
            disabled={disabled}
            readOnly={readOnly}
            onToggle={onToggle}
            collapsible
            forceOpen={!!q}
          />
        </>
      )}

      {!readOnly && (
        <div className="mt-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300 mb-1">
            Add a tag
          </div>
          <Autocomplete
            kind="tags"
            allTags
            minChars={2}
            allowFreeText={false}
            placeholder="Type to find a tag…"
            disabled={disabled}
            onPick={onAdd}
          />
        </div>
      )}
    </div>
  );
}
