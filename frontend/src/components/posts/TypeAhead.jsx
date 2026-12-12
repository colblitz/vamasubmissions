import { useState, useEffect, useRef } from "react";
import api from "../../services/api";

/**
 * Text input that suggests values from /api/posts/autocomplete/<kind> while typing.
 * Picking a suggestion, or pressing Enter, calls onPick(value) and clears the box.
 */
export default function TypeAhead({
  kind,
  onPick,
  placeholder,
  allTags = false,
  disabled = false,
}) {
  const [text, setText] = useState("");
  const [options, setOptions] = useState([]);
  const box = useRef(null);

  useEffect(() => {
    if (text.trim().length < 2) {
      setOptions([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(`/api/posts/autocomplete/${kind}`, {
          params: { q: text.trim(), limit: 12, all_tags: allTags },
        });
        setOptions(data || []);
      } catch (err) {
        console.error("Autocomplete error:", err);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [text, kind, allTags]);

  useEffect(() => {
    const close = (e) => {
      if (box.current && !box.current.contains(e.target)) setOptions([]);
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
  };

  return (
    <div className="relative" ref={box}>
      <input
        type="text"
        value={text}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            pick(options[0] && options.length === 1 ? options[0] : text);
          }
        }}
        className="w-full px-3 py-2 border border-gray-300 rounded text-sm text-gray-900 placeholder-gray-500 min-h-[40px] focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      />
      {options.length > 0 && (
        <div className="absolute z-40 w-full mt-1 bg-white border border-gray-300 rounded shadow-lg max-h-56 overflow-y-auto">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => pick(o)}
              className="w-full text-left px-3 py-2 text-sm text-gray-900 hover:bg-gray-100 min-h-[40px]"
            >
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
