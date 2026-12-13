import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { siteContent } from "../content/siteContent";
import { useAuth } from "../hooks/useAuth";
import Card from "../components/ui/Card";
import { buttonClass } from "../components/ui/buttonClass";
import { ChevronIcon } from "../components/common/icons";
import usePageTitle from "../hooks/usePageTitle";

export default function AboutPage() {
  usePageTitle("About");
  const { isAdmin, isGuest } = useAuth();
  const [progressFailed, setProgressFailed] = useState(false);
  const [progress, setProgress] = useState(null);
  const [keyboardShortcutsOpen, setKeyboardShortcutsOpen] = useState(false);

  useEffect(() => {
    if (isGuest) return;
    api
      .get("/api/review/progress")
      .then((r) => setProgress(r.data))
      .catch((err) => {
        console.error("Error fetching review progress:", err);
        setProgressFailed(true);
      });
  }, [isGuest]);

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-8">
        {siteContent.about.heading}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column: About Content */}
        <div className="space-y-6">
          <Card padding="p-6">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
              {siteContent.about.welcome.heading}
            </h2>
            <div className="max-w-3xl text-gray-700 dark:text-gray-300">
              {siteContent.about.welcome.paragraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className="text-base md:text-sm leading-relaxed mb-6"
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </Card>

          <Card padding="p-6">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
              {siteContent.about.howItWorks.heading}
            </h2>
            <div className="max-w-3xl text-gray-700 dark:text-gray-300">
              {siteContent.about.howItWorks.sections.map((section, idx) => (
                <p
                  key={idx}
                  className="text-base md:text-sm leading-relaxed mb-6"
                >
                  <strong>{section.title}:</strong> {section.description}
                </p>
              ))}
            </div>
          </Card>

          <Card padding="p-6">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
              {siteContent.about.roadmap.heading}
            </h2>
            <div className="max-w-3xl text-gray-700 dark:text-gray-300">
              <ul className="list-disc list-inside space-y-2 text-base md:text-sm leading-relaxed">
                {siteContent.about.roadmap.items.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </Card>

          <Card padding="">
            <h2>
              <button
                type="button"
                onClick={() => setKeyboardShortcutsOpen(!keyboardShortcutsOpen)}
                aria-expanded={keyboardShortcutsOpen}
                className="w-full px-6 py-4 min-h-[44px] flex justify-between items-center gap-3 text-left text-2xl font-semibold text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                Keyboard shortcuts
                <ChevronIcon
                  dir="right"
                  className={`w-5 h-5 shrink-0 text-gray-600 dark:text-gray-400 transition-transform ${keyboardShortcutsOpen ? "rotate-90" : ""}`}
                />
              </button>
            </h2>
            {keyboardShortcutsOpen && (
              <div className="px-6 pb-6 max-w-3xl text-gray-700 dark:text-gray-300 space-y-4">
                {/* Search & Browse */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                    Search & Browse
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between items-center py-1">
                      <span>Search by title</span>
                      <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded text-xs font-mono">
                        Enter
                      </kbd>
                    </div>
                  </div>
                </div>

                {/* Post page */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                    Post page
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between items-center py-1">
                      <span>Show or hide the tags panel</span>
                      <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded text-xs font-mono">
                        T
                      </kbd>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span>Previous post in the results</span>
                      <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded text-xs font-mono">
                        ← Left Arrow
                      </kbd>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span>Next post in the results</span>
                      <kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded text-xs font-mono">
                        → Right Arrow
                      </kbd>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </Card>

          <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-green-900 dark:text-green-100 mb-3">
              {siteContent.about.contact.heading}
            </h2>
            <p className="text-base md:text-sm text-green-800 dark:text-green-200 leading-relaxed max-w-3xl">
              {siteContent.about.contact.text}
            </p>
          </div>
        </div>

        {/* Right Column: review progress */}
        <div className="space-y-6">
          <Card padding="p-6">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
              {siteContent.about.progress.heading}
            </h2>
            {progress ? (
              <>
                <div className="text-3xl font-bold text-green-800 dark:text-green-300">
                  {progress.reviewed.toLocaleString()}{" "}
                  <span className="text-lg font-normal text-gray-600 dark:text-gray-400">
                    of {progress.total.toLocaleString()} posts reviewed
                  </span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 mt-3 overflow-hidden">
                  <div
                    className="bg-green-600 h-3"
                    style={{
                      width: `${progress.total ? (100 * progress.reviewed) / progress.total : 0}%`,
                    }}
                  />
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-4 leading-relaxed">
                  {siteContent.about.progress.text}
                </p>
                <div className="flex flex-wrap gap-3 mt-4">
                  {!isGuest && (
                    <Link to="/review" className={buttonClass("success")}>
                      {siteContent.about.progress.button}
                    </Link>
                  )}
                  {isAdmin() && (
                    <Link
                      to="/admin/activity"
                      className={buttonClass("secondary")}
                    >
                      Who has been reviewing
                    </Link>
                  )}
                </div>
              </>
            ) : (
              <p className="text-gray-600 dark:text-gray-400">
                {isGuest
                  ? "Reviewing is for Patreon members."
                  : progressFailed
                    ? "Review progress isn't available right now."
                    : "Loading…"}
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
