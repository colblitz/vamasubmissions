import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { getSkipped, setSkipped } from "../utils/reviewQueue";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Spinner from "../components/ui/Spinner";
import usePageTitle from "../hooks/usePageTitle";

/**
 * The Review queue: jumps to the next post nobody has reviewed (the post page does the reviewing).
 * Only shows something when there is nothing left to review.
 */
export default function ReviewPage() {
  usePageTitle("Review");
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

  if (status === "loading") return <Spinner label="Finding the next post" />;

  const skipped = getSkipped().length;
  return (
    <Card
      padding="p-10"
      className="max-w-xl mx-auto text-center text-gray-700 dark:text-gray-300"
    >
      <h1 className="sr-only">Review</h1>
      {status === "error" ? (
        <>
          <p role="alert" className="text-red-700 dark:text-red-300 mb-4">
            {error}
          </p>
          <Button onClick={load}>Try again</Button>
        </>
      ) : skipped > 0 ? (
        <>
          <p className="mb-4">No more posts apart from the ones you skipped.</p>
          <Button
            onClick={() => {
              setSkipped([]);
              load();
            }}
          >
            Show skipped posts again
          </Button>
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
    </Card>
  );
}
