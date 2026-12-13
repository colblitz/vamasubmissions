import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import AuthShell from "../components/auth/AuthShell";
import Button from "../components/ui/Button";
import Spinner from "../components/ui/Spinner";
import usePageTitle from "../hooks/usePageTitle";

export default function CallbackPage() {
  usePageTitle("Signing in");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { handleOAuthCallback } = useAuth();
  const [error, setError] = useState(null);

  useEffect(() => {
    const token = searchParams.get("token");
    const errorParam = searchParams.get("error");

    // Check for error from backend (e.g., tier 1 restriction)
    if (errorParam) {
      navigate(`/login?error=${encodeURIComponent(errorParam)}`);
      return;
    }

    if (!token) {
      setError("No token received from authentication");
      return;
    }

    const processCallback = async () => {
      try {
        await handleOAuthCallback(token);
        navigate("/search");
      } catch (err) {
        console.error("OAuth callback error:", err);
        setError("Failed to complete authentication");
      }
    };

    processCallback();
  }, [searchParams, handleOAuthCallback, navigate]);

  if (error) {
    return (
      <AuthShell>
        <h1 className="text-2xl font-bold mb-4">Authentication failed</h1>
        <p role="alert" className="text-gray-600 dark:text-gray-400 mb-6">
          {error}
        </p>
        <Button onClick={() => navigate("/login")}>Back to login</Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <Spinner label="Completing authentication" className="mb-4" />
      <h1 className="text-2xl font-bold mb-2">Completing authentication</h1>
      <p className="text-gray-600 dark:text-gray-400">Please wait…</p>
    </AuthShell>
  );
}
