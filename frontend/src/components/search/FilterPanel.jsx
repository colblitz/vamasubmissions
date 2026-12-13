import { useState } from "react";
import Autocomplete from "../common/Autocomplete";
import Card from "../ui/Card";
import { Select, Input } from "../ui/fields";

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

function Mode({ field, exclude, onChange }) {
  const base = "px-3 min-h-[32px] text-xs font-medium";
  return (
    <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
      <span aria-hidden="true">Add as</span>
      <div
        role="group"
        aria-label={`Add ${field.label.toLowerCase()} as include or exclude`}
        className="flex shrink-0 rounded-lg overflow-hidden ring-1 ring-gray-300 dark:ring-gray-600"
      >
        <button
          type="button"
          aria-pressed={!exclude}
          onClick={() => onChange(false)}
          className={`${base} ${
            !exclude
              ? "bg-green-700 text-white"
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
              ? "bg-red-700 text-white"
              : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
          }`}
        >
          Exclude
        </button>
      </div>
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
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {field.label}
        </div>
        <Mode field={field} exclude={exclude} onChange={setExclude} />
      </div>
      <Autocomplete
        kind={field.kind}
        onPick={add}
        inputClassName={exclude ? "ring-1 ring-red-500 border-red-500" : ""}
        placeholder={
          exclude
            ? field.placeholder.replace("Add", "Exclude")
            : field.placeholder
        }
      />
    </div>
  );
}

/** The detailed filters: one box per field with an include / exclude switch, review status, dates. */
export default function FilterPanel({ params, onChange }) {
  const badRange =
    params.dateFrom && params.dateTo && params.dateFrom > params.dateTo;
  const label = "text-sm font-medium text-gray-700 dark:text-gray-300";
  return (
    <Card className="mt-3 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {FIELDS.map((f) => (
          <Row key={f.kind} field={f} params={params} onChange={onChange} />
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <label className={label}>
          <span className="block mb-1">Review status</span>
          <Select
            value={params.reviewed}
            onChange={(e) => onChange({ reviewed: e.target.value })}
            className="w-auto text-sm"
          >
            <option value="">All posts</option>
            <option value="true">Reviewed by a person</option>
            <option value="false">Not reviewed yet</option>
          </Select>
        </label>

        <div>
          <div className="flex items-end gap-2">
            <label className={label}>
              <span className="block mb-1">From</span>
              <Input
                type="date"
                value={params.dateFrom}
                aria-invalid={badRange || undefined}
                onChange={(e) => onChange({ dateFrom: e.target.value })}
                className="w-auto text-sm"
              />
            </label>
            <label className={label}>
              <span className="block mb-1">To</span>
              <Input
                type="date"
                value={params.dateTo}
                aria-invalid={badRange || undefined}
                onChange={(e) => onChange({ dateTo: e.target.value })}
                className="w-auto text-sm"
              />
            </label>
          </div>
          {badRange && (
            <p
              role="alert"
              className="mt-1 text-xs text-red-700 dark:text-red-300"
            >
              “From” is after “To”, so nothing can match.
            </p>
          )}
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
    </Card>
  );
}
