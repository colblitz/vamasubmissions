import { useState } from "react";
import api from "../../services/api";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import Card from "../ui/Card";
import { useConfirm } from "../ui/confirmContext";
import { formatDate } from "../../utils/format";

export default function PendingGlobalEdits({ globalEdits, onRefresh }) {
  const confirm = useConfirm();
  const [successMessages, setSuccessMessages] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [expandedPreview, setExpandedPreview] = useState(null); // editId
  const [previewData, setPreviewData] = useState({});

  const executeAction = async (edit, action) => {
    const editId = edit.id;
    const ok = await confirm(
      action === "approve"
        ? {
            title: "Approve and apply?",
            message: `This changes ${edit.affected_count} post${edit.affected_count !== 1 ? "s" : ""} right away.`,
            confirmLabel: "Approve",
          }
        : {
            title: "Reject this bulk edit?",
            message: "Nothing is changed; the suggestion is dismissed.",
            confirmLabel: "Reject",
            danger: true,
          },
    );
    if (!ok) return;
    setErrorMessage("");

    try {
      if (action === "approve") {
        await api.post(`/api/global-edits/${editId}/approve`);
        setSuccessMessages((prev) => ({
          ...prev,
          [editId]: "✓ Approved & Applied!",
        }));
        setTimeout(() => {
          setSuccessMessages((prev) => {
            const { [editId]: _, ...rest } = prev;
            return rest;
          });
          if (onRefresh) onRefresh();
        }, 1500);
      } else if (action === "reject") {
        await api.post(`/api/global-edits/${editId}/reject`);
        setSuccessMessages((prev) => ({ ...prev, [editId]: "✓ Rejected" }));
        setTimeout(() => {
          setSuccessMessages((prev) => {
            const { [editId]: _, ...rest } = prev;
            return rest;
          });
          if (onRefresh) onRefresh();
        }, 1500);
      }
    } catch (err) {
      setErrorMessage(
        err.response?.data?.detail || `Failed to ${action} global edit`,
      );
      setTimeout(() => setErrorMessage(""), 5000);
    }
  };

  const togglePreview = async (editId) => {
    if (expandedPreview === editId) {
      setExpandedPreview(null);
      return;
    }

    // Fetch preview if not already loaded
    if (!previewData[editId]) {
      try {
        const response = await api.get(`/api/global-edits/${editId}/preview`);
        setPreviewData((prev) => ({ ...prev, [editId]: response.data }));
      } catch {
        setErrorMessage("Failed to load preview");
        setTimeout(() => setErrorMessage(""), 3000);
        return;
      }
    }

    setExpandedPreview(editId);
  };

  const formatFieldName = (fieldName) => {
    return fieldName.charAt(0).toUpperCase() + fieldName.slice(1);
  };

  if (!globalEdits || globalEdits.length === 0) {
    return (
      <p className="text-center py-12 text-gray-600 dark:text-gray-400">
        No pending bulk edits
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <Alert tone="error" className="mb-4">
        {errorMessage}
      </Alert>

      {globalEdits.map((edit) => (
        <Card key={edit.id}>
          <div className="flex gap-4 items-start">
            {/* Icon */}
            <div className="w-12 h-12 shrink-0 bg-purple-100 dark:bg-purple-900/40 rounded flex items-center justify-center">
              <svg
                className="w-6 h-6 text-purple-600 dark:text-purple-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                />
              </svg>
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-1 bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-200 text-xs font-medium rounded">
                  GLOBAL
                </span>
                {/* Action badge for new format */}
                {edit.action && (
                  <span
                    className={`px-2 py-1 text-xs font-medium rounded ${
                      edit.action === "ADD"
                        ? "bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-200"
                        : edit.action === "REPLACE"
                          ? "bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200"
                          : "bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200"
                    }`}
                  >
                    {edit.action}
                  </span>
                )}
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {formatFieldName(edit.field_name)}
                </span>
              </div>
              <div className="text-sm text-gray-900 dark:text-gray-100 mb-1">
                {/* New format: pattern + action + action_value */}
                {edit.pattern ? (
                  <>
                    <span className="font-medium text-blue-600 dark:text-blue-400">
                      Pattern: "{edit.pattern}"
                    </span>
                    {" → "}
                    {edit.action === "ADD" ? (
                      <span className="font-medium text-green-700 dark:text-green-400">
                        Add: "{edit.action_value}"
                      </span>
                    ) : edit.action === "REPLACE" ? (
                      <span className="font-medium text-blue-600 dark:text-blue-400">
                        Replace with: "{edit.action_value}"
                      </span>
                    ) : (
                      <span className="font-medium text-red-600 dark:text-red-400">
                        Delete matching
                      </span>
                    )}
                  </>
                ) : (
                  /* Old format fallback: old_value → new_value */
                  <>
                    <span className="font-medium text-red-600 dark:text-red-400">
                      "{edit.old_value}"
                    </span>
                    {" → "}
                    <span className="font-medium text-green-700 dark:text-green-400">
                      "{edit.new_value}"
                    </span>
                  </>
                )}
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400">
                Affects {edit.affected_count} post
                {edit.affected_count !== 1 ? "s" : ""} • Suggested by{" "}
                {edit.suggester_username} • {formatDate(edit.created_at)}
              </div>

              {/* Preview Toggle */}
              <button
                type="button"
                aria-expanded={expandedPreview === edit.id}
                onClick={() => togglePreview(edit.id)}
                className="text-sm text-blue-700 dark:text-blue-400 hover:underline mt-2 min-h-[32px]"
              >
                {expandedPreview === edit.id ? "Hide Preview" : "Show Preview"}
              </button>

              {/* Expanded Preview */}
              {expandedPreview === edit.id && previewData[edit.id] && (
                <div className="mt-3 border-t border-gray-200 dark:border-gray-700 pt-3">
                  <div className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">
                    Affected Posts ({previewData[edit.id].affected_count}):
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {previewData[edit.id].affected_posts
                      .slice(0, 10)
                      .map((post) => (
                        <div
                          key={post.id}
                          className="bg-gray-50 dark:bg-gray-900 p-2 rounded text-xs"
                        >
                          <div className="font-medium text-gray-900 dark:text-gray-100">
                            {post.title}
                          </div>
                          <div className="text-gray-600 dark:text-gray-400 mt-1">
                            Current: {post.current_values.join(", ")}
                          </div>
                        </div>
                      ))}
                    {previewData[edit.id].affected_posts.length > 10 && (
                      <p className="text-gray-600 dark:text-gray-400 text-xs italic">
                        ... and{" "}
                        {previewData[edit.id].affected_posts.length - 10} more
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2 shrink-0">
              {successMessages[edit.id] ? (
                <span
                  role="status"
                  className="text-green-700 dark:text-green-400 font-medium text-sm whitespace-nowrap"
                >
                  {successMessages[edit.id]}
                </span>
              ) : (
                <>
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => executeAction(edit, "approve")}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => executeAction(edit, "reject")}
                  >
                    Reject
                  </Button>
                </>
              )}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
