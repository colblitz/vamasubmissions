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

export function MenuIcon({ className = "w-6 h-6" }) {
  return (
    <svg className={className} {...base}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

export function SunIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} {...base}>
      <path d="M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

export function MoonIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} {...base}>
      <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
    </svg>
  );
}

export function MonitorIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} {...base}>
      <path d="M4 5h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1zM8 21h8M12 17v4" />
    </svg>
  );
}
