import { useState } from "react";
import Autocomplete from "../common/Autocomplete";

const FIELDS = [
  {
    kind: "characters",
    label: "Characters",
    include: "characters",
    exclude: "excludeCharacters",
    placeholder: "Add a character…",
    no: "noCharacters",
  },
  {
    kind: "series",
    label: "Series",
    include: "series",
    exclude: "excludeSeries",
    placeholder: "Add a series…",
    no: "noSeries",
  },
  {
    kind: "tags",
    label: "Tags",
    include: "tags",
    exclude: "excludeTags",
    placeholder: "Add a tag…",
    no: "noTags",
  },
];

function Mode({ exclude, onChange }) {
  const base = "px-3 min-h-[44px] text-sm font-medium";
  return (
    <div
      role="group"
      aria-label="Include or exclude"
      className="flex shrink-0 rounded-lg overflow-hidden ring-1 ring-gray-300 dark:ring-gray-600"
    >
      <button
        type="button"
        aria-pressed={!exclude}
        onClick={() => onChange(false)}
        className={`${base} ${
          !exclude
            ? "bg-green-600 text-white"
            : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
        }`}
      >
        Include
      </button>
      <button
        type="button"
        aria-pressed={exclude}
        onClick={() => onChange(true)}
        className={`${base} ${
          exclude
            ? "bg-red-600 text-white"
            : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
        }`}
      >
        Exclude
      </button>
    </div>
  );
}

function Row({ field, params, onChange }) {
  const [exclude, setExclude] = useState(false);
  const key = exclude ? field.exclude : field.include;
  const add = (value) => {
    if (!params[key].includes(value))
      onChange({ [key]: [...params[key], value] });
  };
  return (
    <div>
      <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {field.label}
      </div>
      <div className="flex gap-2">
        <Autocomplete
          kind={field.kind}
          onPick={add}
          className="flex-1 min-w-0"
          placeholder={
            exclude
              ? field.placeholder.replace("Add", "Exclude")
              : field.placeholder
          }
        />
        <Mode exclude={exclude} onChange={setExclude} />
      </div>
    </div>
  );
}

const inputClass =
  "px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 min-h-[44px]";

/** The detailed filters: one box per field with an include / exclude switch, review status, dates. */
export default function FilterPanel({ params, onChange }) {
  return (
    <div className="mt-3 p-4 bg-white dark:bg-gray-800 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {FIELDS.map((f) => (
          <Row key={f.kind} field={f} params={params} onChange={onChange} />
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
          <span className="block mb-1">Review status</span>
          <select
            value={params.reviewed}
            onChange={(e) => onChange({ reviewed: e.target.value })}
            className={inputClass}
          >
            <option value="">All posts</option>
            <option value="true">Reviewed by a person</option>
            <option value="false">Not reviewed yet</option>
          </select>
        </label>

        <div className="flex items-end gap-2">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            <span className="block mb-1">From</span>
            <input
              type="date"
              value={params.dateFrom}
              onChange={(e) => onChange({ dateFrom: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            <span className="block mb-1">To</span>
            <input
              type="date"
              value={params.dateTo}
              onChange={(e) => onChange({ dateTo: e.target.value })}
              className={inputClass}
            />
          </label>
        </div>

        <fieldset className="text-sm text-gray-700 dark:text-gray-300">
          <legend className="font-medium mb-1">Only posts without</legend>
          <div className="flex gap-4 min-h-[44px] items-center">
            {FIELDS.map((f) => (
              <label key={f.no} className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={params[f.no]}
                  onChange={(e) => onChange({ [f.no]: e.target.checked })}
                  className="w-4 h-4"
                />
                {f.label.toLowerCase()}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
