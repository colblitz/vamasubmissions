const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  viewBox: "0 0 24 24",
  "aria-hidden": true,
};

export function ExternalIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} {...base}>
      <path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
    </svg>
  );
}

export function SearchIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} {...base}>
      <path d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
    </svg>
  );
}

export function FilterIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} {...base}>
      <path d="M3 5h18M6 12h12M10 19h4" />
    </svg>
  );
}

export function CheckIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} {...base} strokeWidth={3}>
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}

export function CloseIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} {...base}>
      <path d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

export function ChevronIcon({ dir = "right", className = "w-5 h-5" }) {
  const d = dir === "left" ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7";
  return (
    <svg className={className} {...base}>
      <path d={d} />
    </svg>
  );
}
