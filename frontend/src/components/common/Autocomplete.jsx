import { useState, useEffect, useRef, useId } from "react";
import api from "../../services/api";

/**
 * Text input with suggestions from /api/posts/autocomplete/<kind>.
 * Arrow keys move through the suggestions, Enter picks the highlighted one (or, with allowFreeText,
 * whatever was typed), Escape closes. Picking calls onPick(value) and clears the box.
 *
 * @param {string} kind - "characters" | "series" | "tags"
 * @param {function} onPick - called with the chosen value
 * @param {number} minChars - characters needed before suggestions are fetched
 * @param {boolean} allTags - for kind "tags": also tags no post has yet (to add one to a post)
 * @param {boolean} allowFreeText - Enter with no highlighted suggestion picks the typed text
 */
export default function Autocomplete({
  kind,
  onPick,
  placeholder,
  minChars = 1,
  allTags = false,
  allowFreeText = true,
  disabled = false,
  className = "",
  inputClassName = "",
  ariaLabel,
}) {
  const [text, setText] = useState("");
  const [options, setOptions] = useState([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const listId = useId();

  useEffect(() => {
    const q = text.trim();
    if (q.length < minChars) {
      setOptions([]);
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
    onPick(v);
    setText("");
    setOptions([]);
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

  const showList = open && options.length > 0;

  return (
    <div className={`relative ${className}`} ref={box}>
      <input
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={ariaLabel || placeholder}
        autoComplete="off"
        value={text}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => options.length > 0 && setOpen(true)}
        onKeyDown={onKeyDown}
        className={`w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60 ${inputClassName}`}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-40 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-64 overflow-y-auto"
        >
          {options.map((o, i) => (
            <li key={o} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
                className={`w-full text-left px-3 py-2 text-sm text-gray-900 dark:text-gray-100 min-h-[40px] ${
                  i === active
                    ? "bg-blue-50 dark:bg-gray-700"
                    : "hover:bg-gray-100 dark:hover:bg-gray-700"
                }`}
              >
                {o}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
