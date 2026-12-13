import { useState, useEffect, useCallback } from "react";
import api from "../../services/api";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Spinner from "../../components/ui/Spinner";
import Tabs from "../../components/ui/Tabs";
import { Field, Input } from "../../components/ui/fields";
import { useConfirm } from "../../components/ui/confirmContext";
import Autocomplete from "../../components/common/Autocomplete";
import { ChevronIcon } from "../../components/common/icons";
import usePageTitle from "../../hooks/usePageTitle";
import { formatDate } from "../../utils/format";

const TH =
  "text-left py-2 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300";
const LINK = "min-h-[36px] px-2 text-sm font-medium hover:underline";

export default function AliasesPage() {
  usePageTitle("Manage aliases");
  const confirm = useConfirm();
  // Tab state
  const [activeTab, setActiveTab] = useState("characters");

  // UI state
  const [showSuggestions, setShowSuggestions] = useState(true);

  // Data state
  const [, setAliases] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [groupedAliases, setGroupedAliases] = useState({});

  // Form state
  const [canonicalValue, setCanonicalValue] = useState("");
  const [aliasValue, setAliasValue] = useState("");

  // Edit state
  const [editingAlias, setEditingAlias] = useState(null);

  // Loading and feedback state
  const [loading, setLoading] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState(null);

  // Fetch aliases for the current tab
  const fetchAliases = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await api.get("/api/aliases/", {
        params: { field_type: activeTab },
      });

      const aliasesList = response.data.aliases || [];
      setAliases(aliasesList);

      // Group aliases by canonical value
      const grouped = {};
      aliasesList.forEach((alias) => {
        if (!grouped[alias.canonical_value]) {
          grouped[alias.canonical_value] = [];
        }
        grouped[alias.canonical_value].push(alias);
      });
      setGroupedAliases(grouped);
    } catch (err) {
      console.error("Failed to load aliases:", err);
      setError(err.response?.data?.detail || "Failed to load aliases");
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  // Fetch zero-result suggestions
  const fetchSuggestions = useCallback(async () => {
    setSuggestionsLoading(true);

    try {
      const response = await api.get("/api/aliases/suggestions", {
        params: { field_type: activeTab },
      });

      setSuggestions(response.data.suggestions || []);
    } catch (err) {
      console.error("Failed to load suggestions:", err);
    } finally {
      setSuggestionsLoading(false);
    }
  }, [activeTab]);

  // Create a new alias
  const handleCreateAlias = async (e) => {
    e.preventDefault();

    if (!canonicalValue.trim() || !aliasValue.trim()) {
      setError("Both canonical value and alias are required");
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      await api.post("/api/aliases/", {
        field_type: activeTab,
        canonical_value: canonicalValue.trim(),
        alias_value: aliasValue.trim(),
      });

      setSuccess("Alias created.");
      setCanonicalValue("");
      setAliasValue("");
      fetchAliases();

      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      console.error("Failed to create alias:", err);

      // Extract error message properly
      let errorMessage = "Failed to create alias";
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === "string") {
          errorMessage = err.response.data.detail;
        } else if (Array.isArray(err.response.data.detail)) {
          // FastAPI validation errors are arrays
          errorMessage = err.response.data.detail.map((e) => e.msg).join(", ");
        } else {
          errorMessage = JSON.stringify(err.response.data.detail);
        }
      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);
    }
  };

  // Create alias from suggestion
  const handleCreateFromSuggestion = async (searchTerm) => {
    setCanonicalValue("");
    setAliasValue(searchTerm);
    setShowSuggestions(false);

    // Scroll to the add form
    setTimeout(() => {
      document
        .getElementById("add-alias-form")
        ?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  const deleteSuggestion = async (searchTerm) => {
    const ok = await confirm({
      title: "Delete this search term?",
      message: `“${searchTerm}” is removed from the zero-result list.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    setError(null);
    setSuccess(null);

    try {
      await api.delete(
        `/api/aliases/suggestions/${activeTab}/${encodeURIComponent(searchTerm)}`,
      );

      setSuccess("Search term deleted.");
      fetchSuggestions();

      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to delete suggestion");
    }
  };

  const deleteAlias = async (alias) => {
    const ok = await confirm({
      title: "Delete this alias?",
      message: `“${alias.alias_value}” will no longer find “${alias.canonical_value}”.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    setError(null);
    setSuccess(null);

    try {
      await api.delete(`/api/aliases/${alias.id}`);

      setSuccess("Alias deleted.");
      fetchAliases();

      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to delete alias");
    }
  };

  // Update an alias
  const handleUpdateAlias = async (aliasId, newAliasValue) => {
    if (!newAliasValue.trim()) {
      setError("Alias value cannot be empty");
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      await api.patch(`/api/aliases/${aliasId}`, {
        alias_value: newAliasValue.trim(),
      });

      setSuccess("Alias updated.");
      setEditingAlias(null);
      fetchAliases();

      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to update alias");
    }
  };

  // Load aliases when tab changes
  useEffect(() => {
    fetchAliases();
  }, [fetchAliases]);

  // Load suggestions when suggestions section is opened
  useEffect(() => {
    if (showSuggestions) {
      fetchSuggestions();
    }
  }, [showSuggestions, fetchSuggestions]);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <Card padding="p-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
          Manage aliases
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Create and manage aliases for characters, series, and tags to improve
          search accuracy
        </p>
      </Card>

      <Alert tone="success">{success}</Alert>
      <Alert tone="error" onDismiss={() => setError(null)}>
        {error}
      </Alert>

      <Card padding="p-6">
        <Tabs
          className="mb-6"
          label="Kind of name"
          idPrefix="alias"
          value={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: "characters", label: "Characters" },
            { id: "series", label: "Series" },
            { id: "tags", label: "Tags" },
          ]}
        />

        <div id="alias-panel" role="tabpanel">
          <section className="mb-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
              Add a new alias
            </h2>
            <form
              id="add-alias-form"
              onSubmit={handleCreateAlias}
              className="space-y-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg"
            >
              <Field label="Canonical value">
                {(id) => (
                  <Autocomplete
                    id={id}
                    key={activeTab}
                    kind={activeTab}
                    minChars={2}
                    value={canonicalValue}
                    onChange={setCanonicalValue}
                    placeholder={`Enter canonical ${activeTab.replace(/s$/, "")} name`}
                  />
                )}
              </Field>
              <Field label="Alias">
                {(id) => (
                  <Input
                    id={id}
                    type="text"
                    value={aliasValue}
                    onChange={(e) => setAliasValue(e.target.value)}
                    placeholder="Enter alias or alternate spelling"
                  />
                )}
              </Field>
              <Button type="submit">Add alias</Button>
            </form>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
              Existing aliases
            </h2>

            {loading ? (
              <Spinner label="Loading aliases" className="py-8" />
            ) : Object.keys(groupedAliases).length === 0 ? (
              <p className="text-gray-600 dark:text-gray-400 text-center py-8">
                No aliases found for this category
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th scope="col" className={TH}>
                        Canonical value
                      </th>
                      <th scope="col" className={TH}>
                        Alias
                      </th>
                      <th scope="col" className={`${TH} text-right`}>
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(groupedAliases).flatMap(
                      ([canonical, aliasList]) =>
                        aliasList.map((alias) => (
                          <tr
                            key={alias.id}
                            className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700"
                          >
                            <td className="py-2 px-4 font-medium text-gray-900 dark:text-gray-100">
                              {canonical}
                            </td>
                            <td className="py-2 px-4">
                              {editingAlias === alias.id ? (
                                <Input
                                  type="text"
                                  aria-label={`New spelling of ${alias.alias_value}`}
                                  defaultValue={alias.alias_value}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      handleUpdateAlias(
                                        alias.id,
                                        e.target.value,
                                      );
                                    } else if (e.key === "Escape") {
                                      setEditingAlias(null);
                                    }
                                  }}
                                  onBlur={(e) => {
                                    if (e.target.value !== alias.alias_value) {
                                      handleUpdateAlias(
                                        alias.id,
                                        e.target.value,
                                      );
                                    } else {
                                      setEditingAlias(null);
                                    }
                                  }}
                                  autoFocus
                                />
                              ) : (
                                <span className="text-gray-700 dark:text-gray-300">
                                  {alias.alias_value}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-4 text-right whitespace-nowrap">
                              {editingAlias === alias.id ? (
                                <button
                                  type="button"
                                  onClick={() => setEditingAlias(null)}
                                  className={`${LINK} text-gray-700 dark:text-gray-300`}
                                >
                                  Cancel
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setEditingAlias(alias.id)}
                                    className={`${LINK} text-blue-700 dark:text-blue-400`}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteAlias(alias)}
                                    className={`${LINK} text-red-700 dark:text-red-400`}
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        )),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </Card>

      <Card padding="p-6">
        <button
          type="button"
          onClick={() => setShowSuggestions(!showSuggestions)}
          aria-expanded={showSuggestions}
          className="w-full flex items-center justify-between text-left min-h-[44px]"
        >
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
            Zero-result searches
          </h2>
          <ChevronIcon
            dir="right"
            className={`w-5 h-5 text-gray-600 dark:text-gray-400 transition-transform ${
              showSuggestions ? "rotate-90" : ""
            }`}
          />
        </button>

        {showSuggestions && (
          <div className="mt-4">
            {suggestionsLoading ? (
              <Spinner label="Loading suggestions" className="py-8" />
            ) : suggestions.length === 0 ? (
              <p className="text-gray-600 dark:text-gray-400 text-center py-8">
                No zero-result searches found
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th scope="col" className={TH}>
                        Search term
                      </th>
                      <th scope="col" className={TH}>
                        Times searched
                      </th>
                      <th scope="col" className={TH}>
                        Last searched
                      </th>
                      <th scope="col" className={`${TH} text-right`}>
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {suggestions.map((suggestion) => (
                      <tr
                        key={suggestion.search_term}
                        className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700"
                      >
                        <td className="py-2 px-4 font-medium text-gray-900 dark:text-gray-100">
                          {suggestion.search_term}
                        </td>
                        <td className="py-2 px-4 text-gray-700 dark:text-gray-300 tabular-nums">
                          {suggestion.search_count}
                        </td>
                        <td className="py-2 px-4 text-gray-700 dark:text-gray-300">
                          {formatDate(suggestion.last_searched)}
                        </td>
                        <td className="py-2 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              deleteSuggestion(suggestion.search_term)
                            }
                            className={`${LINK} text-red-700 dark:text-red-400`}
                          >
                            Delete
                          </button>
                          <Button
                            size="sm"
                            onClick={() =>
                              handleCreateFromSuggestion(suggestion.search_term)
                            }
                          >
                            Create alias
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
