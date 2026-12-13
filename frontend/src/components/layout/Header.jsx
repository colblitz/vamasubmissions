import { Link, useLocation } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "../../hooks/useAuth";
import { MenuIcon, CloseIcon } from "../common/icons";
import ThemeToggle from "../common/ThemeToggle";

// A post page belongs to whichever list it was opened from: the review queue or the search results
const onPost = (path) => path.startsWith("/post/");
const inQueue = (search) => new URLSearchParams(search).get("queue") === "1";

const LINKS = [
  { to: "/about", label: "About", active: (p) => p === "/about" },
  {
    to: "/search",
    label: "Search",
    active: (p, s) => p === "/search" || (onPost(p) && !inQueue(s)),
  },
  {
    to: "/review",
    label: "Review",
    patron: true,
    active: (p, s) => p === "/review" || (onPost(p) && inQueue(s)),
  },
  {
    to: "/admin/aliases",
    label: "Manage Aliases",
    admin: true,
    active: (p) => p === "/admin/aliases",
  },
  {
    to: "/admin/activity",
    label: "Activity",
    admin: true,
    active: (p) => p === "/admin/activity",
  },
  {
    to: "/admin/stats",
    label: "Stats",
    owner: true,
    active: (p) => p === "/admin/stats",
  },
];

function NavLinks({ vertical, onNavigate }) {
  const { isAdmin, isOwner, isGuest } = useAuth();
  const { pathname, search } = useLocation();
  const visible = LINKS.filter(
    (l) =>
      (!l.patron || !isGuest) &&
      (!l.admin || isAdmin()) &&
      (!l.owner || isOwner()),
  );
  return visible.map((l) => {
    const active = l.active(pathname, search);
    const accent = l.admin || l.owner ? "yellow" : "blue";
    const text =
      accent === "yellow"
        ? "text-yellow-400 hover:text-yellow-300"
        : "text-blue-400 hover:text-blue-300";
    const base = vertical
      ? `px-6 py-3 min-h-[44px] flex items-center hover:bg-gray-700 border-l-4 ${
          active
            ? `bg-gray-700 ${text} ${accent === "yellow" ? "border-yellow-400" : "border-blue-400"}`
            : "border-transparent"
        }`
      : `px-3 xl:px-4 py-3 min-h-[44px] flex items-center whitespace-nowrap rounded-lg hover:bg-gray-700 ${
          active ? `bg-gray-700 ${text}` : "text-gray-100"
        }`;
    return (
      <Link
        key={l.to}
        to={l.to}
        aria-current={active ? "page" : undefined}
        onClick={onNavigate}
        className={`transition-colors ${base}`}
      >
        {l.label}
      </Link>
    );
  });
}

function MobileMenu({ onClose }) {
  const { user, logout } = useAuth();
  const dialog = useRef(null);
  return (
    <dialog
      ref={(el) => {
        dialog.current = el;
        if (el && !el.open) el.showModal();
      }}
      aria-label="Menu"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
      className="drawer fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-80 max-w-[85vw] p-0 bg-gray-800 text-white shadow-xl backdrop:bg-black/50 flex flex-col"
    >
      <div className="flex justify-end p-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="p-3 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-gray-700 hover:text-red-400 transition-colors"
        >
          <CloseIcon className="w-6 h-6" />
        </button>
      </div>
      <div className="px-6 py-4 border-b border-gray-700">
        <div className="text-lg font-semibold">{user.patreon_username}</div>
        <div className="text-sm text-gray-400">
          {user.tier_name || "Free Tier"}
        </div>
      </div>
      <nav
        aria-label="Main"
        className="flex flex-col py-4 flex-1 overflow-y-auto"
      >
        <NavLinks vertical onNavigate={onClose} />
      </nav>
      <div className="p-6 border-t border-gray-700 space-y-4">
        <ThemeToggle variant="segmented" />
        <button
          type="button"
          onClick={() => {
            onClose();
            logout();
          }}
          className="w-full min-h-[44px] px-4 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
        >
          Logout
        </button>
      </div>
    </dialog>
  );
}

export default function Header() {
  const { user, logout, isAuthenticated, loading } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const opener = useRef(null);

  const closeMenu = () => {
    setMenuOpen(false);
    opener.current?.focus();
  };

  // Following a link in the menu changes the page; the menu goes away with it
  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <header className="bg-gray-800 text-white shadow-lg">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-4">
        <Link
          to="/search"
          className="text-2xl font-bold whitespace-nowrap transition-colors hover:text-blue-400"
        >
          VAMA Posts
        </Link>

        {isAuthenticated ? (
          <>
            <nav
              aria-label="Main"
              className="hidden lg:flex items-center gap-1 ml-auto"
            >
              <NavLinks />
            </nav>
            <div className="hidden lg:flex items-center gap-3 border-l border-gray-600 pl-4">
              <ThemeToggle />
              <div className="text-sm whitespace-nowrap">
                <div className="font-semibold">{user.patreon_username}</div>
                <div className="text-gray-400 hidden xl:block">
                  {user.tier_name || "Free Tier"}
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="text-sm hover:text-red-400 transition-colors px-3 min-h-[44px]"
              >
                Logout
              </button>
            </div>

            <div className="flex lg:hidden items-center gap-2">
              <span className="text-xs font-semibold truncate max-w-[40vw]">
                {user.patreon_username}
              </span>
              <button
                ref={opener}
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open menu"
                aria-expanded={menuOpen}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-gray-700 hover:text-blue-400 transition-colors"
              >
                <MenuIcon />
              </button>
            </div>
            {menuOpen && <MobileMenu onClose={closeMenu} />}
          </>
        ) : loading ? null : (
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/login"
              className="inline-flex items-center min-h-[44px] px-4 rounded-lg font-semibold bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Login
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
