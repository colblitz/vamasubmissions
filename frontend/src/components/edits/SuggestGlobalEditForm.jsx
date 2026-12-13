import { useState } from "react";
import api from "../../services/api";
import { normalizeText } from "../../utils/validation";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import Card from "../ui/Card";
import { Field, Input, Select } from "../ui/fields";

export default function SuggestGlobalEditForm({ onSuccess }) {
  const [conditionField, setConditionField] = useState("characters");
  const [pattern, setPattern] = useState("");
  const [action, setAction] = useState("ADD");
  const [actionField, setActionField] = useState("characters");
  const [actionValue, setActionValue] = useState("");
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handlePreview = async () => {
    setError("");
    setPreview(null);

    const normalizedPattern = normalizeText(pattern);
    if (!normalizedPattern) {
      setError("Pattern cannot be empty");
      return;
    }

    setLoading(true);
    try {
      // Preview only needs condition_field and pattern
      const payload = {
        field_name: conditionField,
        pattern: normalizedPattern,
      };

      const response = await api.post("/api/global-edits/preview", payload);
      setPreview(response.data);
    } catch (err) {
      const errorMsg = err.response?.data?.detail || "Failed to preview";
      // Handle validation errors
      if (Array.isArray(errorMsg)) {
        setError(errorMsg.map((e) => e.msg).join(", "));
      } else {
        setError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    setError("");
    setSuccess("");

    const normalizedPattern = normalizeText(pattern);
    if (!normalizedPattern) {
      setError("Pattern is required");
      return;
    }

    if (action === "ADD" || action === "REPLACE") {
      const normalizedActionValue = normalizeText(actionValue);
      if (!normalizedActionValue) {
        setError(`Action value is required for ${action} action`);
        return;
      }
    }

    setLoading(true);
    try {
      const payload = {
        condition_field: conditionField,
        pattern: normalizedPattern,
        action: action,
      };

      if (action === "ADD" || action === "REPLACE") {
        payload.action_field = actionField;
        payload.action_value = normalizeText(actionValue);
      } else {
        // For DELETE, condition_field and action_field are the same
        payload.action_field = conditionField;
      }

      await api.post("/api/global-edits/suggest", payload);

      let actionText;
      if (action === "ADD") {
        actionText = `Add "${normalizeText(actionValue)}" to posts with "${normalizedPattern}"`;
      } else if (action === "REPLACE") {
        actionText = `Replace "${normalizedPattern}" with "${normalizeText(actionValue)}"`;
      } else {
        actionText = `Delete "${normalizedPattern}"`;
      }

      setSuccess(`Global edit suggested: ${actionText}`);
      setPattern("");
      setActionValue("");
      setPreview(null);

      if (onSuccess) {
        onSuccess();
      }

      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to create suggestion");
    } finally {
      setLoading(false);
    }
  };

  const needsValue = action === "ADD" || action === "REPLACE";
  const ACTIONS = [
    ["ADD", "Add"],
    ["REPLACE", "Replace"],
    ["DELETE", "Delete"],
  ];
  const FIELDS = (
    <>
      <option value="characters">Characters</option>
      <option value="series">Series</option>
    </>
  );

  return (
    <Card padding="p-6" className="mb-6">
      <h2 className="text-xl font-bold mb-2 text-gray-900 dark:text-gray-100">
        Suggest a bulk edit
      </h2>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
        Add, replace, or remove values across all posts at once. Supports
        wildcards for pattern matching (case-insensitive).
      </p>

      <Alert tone="success" className="mb-4">
        {success}
      </Alert>
      <Alert tone="error" className="mb-4">
        {error}
      </Alert>

      <div className="space-y-6 mb-4">
        <section className="border-b border-gray-200 dark:border-gray-700 pb-4 space-y-3">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Condition
          </h3>
          <Field
            label="Condition field"
            help="Which field to match the pattern on"
          >
            {(id) => (
              <Select
                id={id}
                value={conditionField}
                onChange={(e) => setConditionField(e.target.value)}
              >
                {FIELDS}
              </Select>
            )}
          </Field>
          <Field
            label="Pattern"
            help={`Use * for wildcards (e.g., "Marin*" matches "Marin", "Marina", "Marine"). Matching is case-insensitive.`}
          >
            {(id) => (
              <Input
                id={id}
                type="text"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                placeholder="e.g., Marin* or Naruto Uzamaki"
              />
            )}
          </Field>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Action
          </h3>
          <fieldset>
            <legend className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Action type
            </legend>
            <div className="flex gap-4">
              {ACTIONS.map(([value, label]) => (
                <label
                  key={value}
                  className="flex items-center gap-2 min-h-[44px] text-gray-900 dark:text-gray-100"
                >
                  <input
                    type="radio"
                    name="global-edit-action"
                    value={value}
                    checked={action === value}
                    onChange={(e) => setAction(e.target.value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {needsValue && (
            <>
              <Field
                label="Action field"
                help={`Which field to ${action === "ADD" ? "add the value to" : "perform the replacement on"}`}
              >
                {(id) => (
                  <Select
                    id={id}
                    value={actionField}
                    onChange={(e) => setActionField(e.target.value)}
                  >
                    {FIELDS}
                  </Select>
                )}
              </Field>
              <Field
                label={action === "ADD" ? "Value to add" : "New value"}
                help={
                  action === "ADD"
                    ? "The value to add to matching posts"
                    : "The value to replace matching patterns with"
                }
              >
                {(id) => (
                  <Input
                    id={id}
                    type="text"
                    value={actionValue}
                    onChange={(e) => setActionValue(e.target.value)}
                    placeholder={
                      action === "ADD"
                        ? "e.g., New Name"
                        : "e.g., Corrected Name"
                    }
                  />
                )}
              </Field>
            </>
          )}
        </section>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          onClick={handlePreview}
          disabled={!pattern || loading}
        >
          {loading ? "Loading…" : "Preview affected posts"}
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!pattern || (needsValue && !actionValue) || loading}
        >
          {loading ? "Submitting…" : "Submit bulk edit"}
        </Button>
      </div>

      {preview && (
        <div className="mt-6 border-t border-gray-200 dark:border-gray-700 pt-4">
          <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
            Preview: {preview.affected_count} post
            {preview.affected_count !== 1 ? "s" : ""} will be affected
          </h3>
          {preview.affected_count === 0 ? (
            <p className="text-gray-600 dark:text-gray-400 text-sm">
              No posts found matching pattern “{pattern}”
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto space-y-2">
              {preview.affected_posts.map((post) => (
                <li
                  key={post.id}
                  className="bg-gray-50 dark:bg-gray-900 p-3 rounded-lg text-sm"
                >
                  <div className="font-medium text-gray-900 dark:text-gray-100">
                    {post.title}
                  </div>
                  <div className="text-gray-600 dark:text-gray-400 mt-1">
                    Current: {post.current_values.join(", ")}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
