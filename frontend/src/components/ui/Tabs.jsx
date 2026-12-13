import { useRef } from "react";

/**
 * A row of tabs: <Tabs tabs={[{id, label}]} value={id} onChange={fn} label="..." />.
 * Left / right arrows move between them. The panel it controls should have role="tabpanel".
 */
export default function Tabs({
  tabs,
  value,
  onChange,
  label,
  idPrefix = "tab",
  className = "",
  children,
}) {
  const refs = useRef({});
  const onKeyDown = (e) => {
    const i = tabs.findIndex((t) => t.id === value);
    let next = null;
    if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
    else if (e.key === "ArrowLeft")
      next = tabs[(i - 1 + tabs.length) % tabs.length];
    else if (e.key === "Home") next = tabs[0];
    else if (e.key === "End") next = tabs[tabs.length - 1];
    if (!next) return;
    e.preventDefault();
    onChange(next.id);
    refs.current[next.id]?.focus();
  };
  return (
    <div
      className={`flex items-end justify-between gap-4 border-b border-gray-200 dark:border-gray-700 ${className}`}
    >
      <div
        role="tablist"
        aria-label={label}
        className="flex overflow-x-auto"
        onKeyDown={onKeyDown}
      >
        {tabs.map((t) => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              ref={(el) => (refs.current[t.id] = el)}
              id={`${idPrefix}-${t.id}`}
              role="tab"
              type="button"
              aria-selected={active}
              aria-controls={`${idPrefix}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={`px-4 sm:px-5 py-3 font-medium min-h-[44px] whitespace-nowrap border-b-2 -mb-px transition-colors ${
                active
                  ? "text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400"
                  : "text-gray-600 dark:text-gray-400 border-transparent hover:text-gray-900 dark:hover:text-gray-100"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {children}
    </div>
  );
}
