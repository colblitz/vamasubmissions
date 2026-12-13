import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { siteContent } from "../../content/siteContent";
import Button from "../ui/Button";
import { Input } from "../ui/fields";

/** Password box for guest access: read-only, images blurred. Collapsed behind a link so Patreon login stays the main action. */
export default function GuestLogin() {
  const { guestLogin } = useAuth();
  const navigate = useNavigate();
  const text = siteContent.login.guest;
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      await guestLogin(password);
      navigate("/search");
    } catch (err) {
      const status = err.response?.status;
      setError(
        status === 401
          ? text.wrong
          : status === 429
            ? text.tooMany
            : status === 404
              ? text.off
              : text.failed,
      );
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 border-t border-gray-200 dark:border-gray-700 pt-6 text-left">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 text-left min-h-[44px]"
      >
        {open ? "▾" : "▸"} {text.toggle}
      </button>
      {open && (
        <form onSubmit={submit} className="mt-2 space-y-3">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {text.description}
          </p>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={text.placeholder}
            aria-label={text.placeholder}
            autoComplete="current-password"
          />
          {error && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
          <Button
            type="submit"
            variant="secondary"
            className="w-full"
            disabled={!password || busy}
          >
            {text.button}
          </Button>
        </form>
      )}
    </div>
  );
}
