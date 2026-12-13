import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { getSkipped, setSkipped } from "../utils/reviewQueue";

/**
 * The Review queue: jumps to the next post nobody has reviewed (the post page does the reviewing).
 * Only shows something when there is nothing left to review.
 */
export default function ReviewPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("loading"); // loading | empty | error
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const { data } = await api.get("/api/review/next", {
        params: { skip: getSkipped().join(",") },
      });
      setProgress(data.progress);
      if (data.post)
        navigate(`/post/${data.post.id}?queue=1`, { replace: true });
      else setStatus("empty");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load the next post");
      setStatus("error");
    }
  }, [navigate]);

  useEffect(() => {
    load();
  }, [load]);

  if (status === "loading") {
    return (
      <div className="py-24 text-center" aria-busy="true">
        <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    );
  }

  const skipped = getSkipped().length;
  return (
    <div className="max-w-xl mx-auto bg-white dark:bg-gray-800 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700 p-10 text-center text-gray-700 dark:text-gray-300">
      {status === "error" ? (
        <>
          <p className="text-red-700 dark:text-red-300 mb-4">{error}</p>
          <button
            onClick={load}
            className="px-4 py-3 bg-blue-600 text-white rounded hover:bg-blue-700 min-h-[44px]"
          >
            Try again
          </button>
        </>
      ) : skipped > 0 ? (
        <>
          <p className="mb-4">No more posts apart from the ones you skipped.</p>
          <button
            onClick={() => {
              setSkipped([]);
              load();
            }}
            className="px-4 py-3 bg-blue-600 text-white rounded hover:bg-blue-700 min-h-[44px]"
          >
            Show skipped posts again
          </button>
        </>
      ) : (
        <p>
          Every post has been reviewed
          {progress
            ? ` (${progress.reviewed.toLocaleString()} of ${progress.total.toLocaleString()})`
            : ""}
          . Thank you!
        </p>
      )}
    </div>
  );
}
