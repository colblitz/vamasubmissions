import { useState, useEffect, useRef, useId } from "react";
import api from "../../services/api";
import { inputClass } from "../ui/fields";

/**
 * Text input with suggestions from /api/posts/autocomplete/<kind>.
 * Arrow keys move through the suggestions, Enter picks the highlighted one (or, with allowFreeText,
 * whatever was typed), Escape closes. Picking calls onPick(value) and clears the box.
 *
 * @param {string} kind - "characters" | "series" | "tags"
 * @param {function} onPick - called with the chosen value
 * @param {number} minChars - characters needed before suggestions are fetched
 * @param {boolean} allTags - for kind "tags": also tags no post has yet (to add one to a post)
 * @param {string} value - optional: makes the box controlled (the page owns the text; a pick sets it
 *   through onChange and leaves it there instead of clearing the box)
 * @param {function} onChange - called with the new text of a controlled box
 * @param {boolean} allowFreeText - Enter with no highlighted suggestion picks the typed text; with no
 *   matches the list offers "Use <text> anyway"
 */
export default function Autocomplete({
  kind,
  onPick,
  placeholder,
  minChars = 1,
  allTags = false,
  allowFreeText = true,
  disabled = false,
  value,
  onChange,
  id,
  className = "",
  inputClassName = "",
  ariaLabel,
}) {
  const [inner, setInner] = useState("");
  const controlled = value !== undefined;
  const text = controlled ? value : inner;
  const setText = (t) => (controlled ? onChange?.(t) : setInner(t));
  const [options, setOptions] = useState([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [settled, setSettled] = useState(""); // the text the options belong to
  const box = useRef(null);
  const picked = useRef(null); // a controlled box shows what was picked; that is not a new search
  const listId = useId();

  useEffect(() => {
    const q = text.trim();
    if (q === picked.current) return undefined;
    if (q.length < minChars) {
      setOptions([]);
      setSettled("");
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(`/api/posts/autocomplete/${kind}`, {
          params: { q, limit: 20, all_tags: allTags },
          signal: controller.signal,
        });
        setOptions(data || []);
        setSettled(q);
        setActive(-1);
        setOpen(true);
      } catch (err) {
        if (err.name !== "CanceledError") {
          console.error("Autocomplete error:", err);
        }
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, kind, allTags, minChars]);

  useEffect(() => {
    const close = (e) => {
      if (box.current && !box.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pick = (value) => {
    const v = value.trim();
    if (!v) return;
    picked.current = v;
    onPick?.(v);
    if (!controlled) setText("");
    else onChange?.(v);
    setOptions([]);
    setSettled("");
    setActive(-1);
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" && options.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp" && options.length) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && active >= 0 && options[active]) pick(options[active]);
      else if (options.length === 1 && !allowFreeText) pick(options[0]);
      else if (allowFreeText) pick(text);
      else if (options.length > 0) pick(options[0]);
    }
  };

  const noMatches =
    open && settled !== "" && settled === text.trim() && options.length === 0;
  const showList = open && options.length > 0;

  return (
    <div className={`relative ${className}`} ref={box}>
      <input
        type="text"
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={
          showList && active >= 0 ? `${listId}-${active}` : undefined
        }
        aria-autocomplete="list"
        aria-label={ariaLabel || placeholder}
        autoComplete="off"
        value={text}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => {
          picked.current = null;
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => options.length > 0 && setOpen(true)}
        onKeyDown={onKeyDown}
        className={`${inputClass} ${inputClassName}`}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-40 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-64 overflow-y-auto"
        >
          {options.map((o, i) => (
            <li
              key={o}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o);
              }}
              className={`cursor-pointer px-3 py-2 text-sm text-gray-900 dark:text-gray-100 min-h-[40px] flex items-center ${
                i === active
                  ? "bg-blue-50 dark:bg-gray-700"
                  : "hover:bg-gray-100 dark:hover:bg-gray-700"
              }`}
            >
              {o}
            </li>
          ))}
        </ul>
      )}
      {noMatches && (
        <div
          role="status"
          className="absolute z-40 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg text-sm"
        >
          <p className="px-3 py-2 text-gray-600 dark:text-gray-400">
            No matches for “{text.trim()}”
          </p>
          {allowFreeText && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(text)}
              className="w-full text-left px-3 py-2 min-h-[40px] border-t border-gray-200 dark:border-gray-700 text-blue-700 dark:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              Use “{text.trim()}” anyway
            </button>
          )}
        </div>
      )}
    </div>
  );
}
