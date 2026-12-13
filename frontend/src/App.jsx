import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthProvider";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import Layout from "./components/layout/Layout";
import { ConfirmProvider } from "./components/ui/ConfirmDialog";

// Pages
import LoginPage from "./pages/LoginPage";
import CallbackPage from "./pages/CallbackPage";

import SearchPage from "./pages/SearchPage";
import ReviewPage from "./pages/ReviewPage";
import PostPage from "./pages/PostPage";
import AboutPage from "./pages/AboutPage";

// Admin pages
import AliasesPage from "./pages/admin/AliasesPage";
import StatsPage from "./pages/admin/StatsPage";
import ActivityPage from "./pages/admin/ActivityPage";

// Smart redirect - everyone goes to search
function HomeRedirect() {
  return <Navigate to="/search" replace />;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ConfirmProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/auth/callback" element={<CallbackPage />} />

            {/* Protected routes - Phase 1 */}
            <Route element={<Layout />}>
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <HomeRedirect />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/search"
                element={
                  <ProtectedRoute>
                    <SearchPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/post/:id"
                element={
                  <ProtectedRoute>
                    <PostPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/review"
                element={
                  <ProtectedRoute requirePatron>
                    <ReviewPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/about"
                element={
                  <ProtectedRoute>
                    <AboutPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin routes */}
              <Route
                path="/admin/aliases"
                element={
                  <ProtectedRoute requireAdmin>
                    <AliasesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/activity"
                element={
                  <ProtectedRoute requireAdmin>
                    <ActivityPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/stats"
                element={
                  <ProtectedRoute requireOwner>
                    <StatsPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            {/* 404 */}
            <Route path="*" element={<Navigate to="/search" replace />} />
          </Routes>
        </ConfirmProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
