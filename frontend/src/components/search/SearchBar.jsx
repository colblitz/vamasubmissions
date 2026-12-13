import { useState, useEffect, useRef } from "react";
import { SearchIcon, FilterIcon, CloseIcon } from "../common/icons";
import { filterCount } from "../../utils/searchQuery";

const LABELS = {
  characters: "Character",
  series: "Series",
  tags: "Tag",
};

function Chip({ tone, onRemove, children, label }) {
  const tones = {
    include:
      "bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-200",
    exclude: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200",
    neutral: "bg-gray-200 text-gray-900 dark:bg-gray-700 dark:text-gray-100",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full text-sm ${tones[tone]}`}
    >
      {children}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
      >
        <CloseIcon className="w-3.5 h-3.5" />
      </button>
    </span>
  );
}

/** The filters that are on, as chips that can be removed one by one. */
export function ActiveFilters({ params, onChange }) {
  const chips = [];
  const lists = [
    ["characters", "characters", "include"],
    ["series", "series", "include"],
    ["tags", "tags", "include"],
    ["excludeCharacters", "characters", "exclude"],
    ["excludeSeries", "series", "exclude"],
    ["excludeTags", "tags", "exclude"],
  ];
  for (const [key, kind, tone] of lists) {
    for (const value of params[key]) {
      chips.push(
        <Chip
          key={`${key}-${value}`}
          tone={tone}
          label={`${tone === "exclude" ? "exclude " : ""}${value}`}
          onRemove={() =>
            onChange({ [key]: params[key].filter((v) => v !== value) })
          }
        >
          {tone === "exclude" && <span className="font-medium">not</span>}
          <span className="opacity-70">{LABELS[kind]}:</span> {value}
        </Chip>,
      );
    }
  }
  for (const [flag, label] of [
    ["noCharacters", "no characters"],
    ["noSeries", "no series"],
    ["noTags", "no tags"],
  ]) {
    if (params[flag]) {
      chips.push(
        <Chip
          key={flag}
          tone="neutral"
          label={label}
          onRemove={() => onChange({ [flag]: false })}
        >
          {label}
        </Chip>,
      );
    }
  }
  if (params.reviewed) {
    chips.push(
      <Chip
        key="reviewed"
        tone="neutral"
        label="review status"
        onRemove={() => onChange({ reviewed: "" })}
      >
        {params.reviewed === "true" ? "reviewed" : "not reviewed yet"}
      </Chip>,
    );
  }
  if (params.dateFrom || params.dateTo) {
    const text =
      params.dateFrom && params.dateFrom === params.dateTo
        ? params.dateFrom
        : `${params.dateFrom || "…"} to ${params.dateTo || "…"}`;
    chips.push(
      <Chip
        key="dates"
        tone="neutral"
        label="dates"
        onRemove={() => onChange({ dateFrom: "", dateTo: "" })}
      >
        {text}
      </Chip>,
    );
  }
  if (chips.length === 0) return null;
  return <div className="flex flex-wrap gap-2 mt-3">{chips}</div>;
}

/** Title / free text search box and the button that opens the filters. */
export default function SearchBar({
  params,
  onChange,
  filtersOpen,
  onToggleFilters,
}) {
  const [text, setText] = useState(params.query);
  const lastCommitted = useRef(params.query);

  // The URL changed from elsewhere (clear all, Back): follow it
  useEffect(() => {
    if (params.query !== lastCommitted.current) {
      lastCommitted.current = params.query;
      setText(params.query);
    }
  }, [params.query]);

  useEffect(() => {
    if (text === lastCommitted.current) return undefined;
    const timer = setTimeout(() => {
      lastCommitted.current = text;
      onChange({ query: text }, { replace: true });
    }, 400);
    return () => clearTimeout(timer);
  }, [text, onChange]);

  const commitNow = () => {
    lastCommitted.current = text;
    onChange({ query: text }, { replace: true });
  };

  const count = filterCount(params);

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <SearchIcon className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitNow();
          }}
          placeholder="Search titles, names, tags…"
          aria-label="Search posts"
          enterKeyHint="search"
          className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      <button
        type="button"
        onClick={onToggleFilters}
        aria-expanded={filtersOpen}
        className={`inline-flex items-center gap-2 px-4 rounded-lg min-h-[44px] ring-1 font-medium ${
          filtersOpen || count > 0
            ? "bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-200 ring-blue-300 dark:ring-blue-700"
            : "bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 ring-gray-300 dark:ring-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
        }`}
      >
        <FilterIcon />
        <span className="hidden sm:inline">Filters</span>
        {count > 0 && (
          <span className="bg-blue-600 text-white text-xs rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center">
            {count}
          </span>
        )}
      </button>
    </div>
  );
}
