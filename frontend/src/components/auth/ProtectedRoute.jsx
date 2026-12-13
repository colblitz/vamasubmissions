import { Navigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import Spinner from "../ui/Spinner";

export default function ProtectedRoute({
  children,
  requireAdmin = false,
  requireOwner = false,
  requirePatron = false,
}) {
  const { isAuthenticated, isAdmin, isOwner, isGuest, loading } = useAuth();

  if (loading) return <Spinner label="Signing you in" />;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if ((requirePatron || requireAdmin || requireOwner) && isGuest) {
    return <Navigate to="/search" replace />;
  }

  if (requireAdmin && !isAdmin()) {
    return <Navigate to="/search" replace />;
  }

  if (requireOwner && !isOwner()) {
    return <Navigate to="/search" replace />;
  }

  return children;
}
