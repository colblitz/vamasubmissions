import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { siteContent } from "../content/siteContent";
import { useAuth } from "../hooks/useAuth";

export default function AboutPage() {
  const { isAdmin } = useAuth();
  const [progress, setProgress] = useState(null);
  const [keyboardShortcutsOpen, setKeyboardShortcutsOpen] = useState(false);

  useEffect(() => {
    api
      .get("/api/review/progress")
      .then((r) => setProgress(r.data))
      .catch((err) => console.error("Error fetching review progress:", err));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-8">
        {siteContent.about.heading}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column: About Content */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">
              {siteContent.about.welcome.heading}
            </h2>
            <div className="max-w-3xl text-gray-700">
              {siteContent.about.welcome.paragraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className="text-base md:text-sm leading-relaxed mb-6"
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">
              {siteContent.about.howItWorks.heading}
            </h2>
            <div className="max-w-3xl text-gray-700">
              {siteContent.about.howItWorks.sections.map((section, idx) => (
                <p
                  key={idx}
                  className="text-base md:text-sm leading-relaxed mb-6"
                >
                  <strong>{section.title}:</strong> {section.description}
                </p>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">
              {siteContent.about.roadmap.heading}
            </h2>
            <div className="max-w-3xl text-gray-700">
              <ul className="list-disc list-inside space-y-2 text-base md:text-sm leading-relaxed">
                {siteContent.about.roadmap.items.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow">
            <button
              onClick={() => setKeyboardShortcutsOpen(!keyboardShortcutsOpen)}
              className="w-full px-6 py-4 flex justify-between items-center text-left hover:bg-gray-50 transition-colors"
            >
              <h2 className="text-2xl font-semibold text-gray-900">
                {keyboardShortcutsOpen ? "▼" : "▶"} Keyboard Shortcuts
              </h2>
            </button>
            {keyboardShortcutsOpen && (
              <div className="px-6 pb-6 max-w-3xl text-gray-700 space-y-4">
                {/* Search & Browse */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    Search & Browse
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between items-center py-1">
                      <span>Search by title</span>
                      <kbd className="px-2 py-1 bg-gray-100 border border-gray-300 rounded text-xs font-mono">
                        Enter
                      </kbd>
                    </div>
                  </div>
                </div>

                {/* Post Modals */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    Post Viewer Modals
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between items-center py-1">
                      <span>Close modal</span>
                      <kbd className="px-2 py-1 bg-gray-100 border border-gray-300 rounded text-xs font-mono">
                        ESC
                      </kbd>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span>Previous post/edit</span>
                      <kbd className="px-2 py-1 bg-gray-100 border border-gray-300 rounded text-xs font-mono">
                        ← Left Arrow
                      </kbd>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span>Next post/edit</span>
                      <kbd className="px-2 py-1 bg-gray-100 border border-gray-300 rounded text-xs font-mono">
                        → Right Arrow
                      </kbd>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span>Scroll thumbnails up</span>
                      <kbd className="px-2 py-1 bg-gray-100 border border-gray-300 rounded text-xs font-mono">
                        Page Up
                      </kbd>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span>Scroll thumbnails down</span>
                      <kbd className="px-2 py-1 bg-gray-100 border border-gray-300 rounded text-xs font-mono">
                        Page Down
                      </kbd>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-green-50 border border-green-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-green-900 mb-3">
              {siteContent.about.contact.heading}
            </h2>
            <p className="text-base md:text-sm text-green-800 leading-relaxed max-w-3xl">
              {siteContent.about.contact.text}
            </p>
          </div>
        </div>

        {/* Right Column: review progress */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">
              {siteContent.about.progress.heading}
            </h2>
            {progress ? (
              <>
                <div className="text-3xl font-bold text-green-700">
                  {progress.reviewed.toLocaleString()}{" "}
                  <span className="text-lg font-normal text-gray-600">
                    of {progress.total.toLocaleString()} posts reviewed
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3 mt-3 overflow-hidden">
                  <div
                    className="bg-green-600 h-3"
                    style={{
                      width: `${progress.total ? (100 * progress.reviewed) / progress.total : 0}%`,
                    }}
                  />
                </div>
                <p className="text-sm text-gray-600 mt-4 leading-relaxed">
                  {siteContent.about.progress.text}
                </p>
                <Link
                  to="/review"
                  className="inline-block mt-4 px-4 py-3 bg-green-600 text-white rounded hover:bg-green-700 font-medium min-h-[44px]"
                >
                  {siteContent.about.progress.button}
                </Link>
                {isAdmin() && (
                  <Link
                    to="/admin/activity"
                    className="inline-block mt-4 ml-3 px-4 py-3 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 font-medium min-h-[44px]"
                  >
                    Who has been reviewing
                  </Link>
                )}
              </>
            ) : (
              <div className="text-gray-500">Loading…</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
