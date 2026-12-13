import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { mockAuth } from "../services/mockAuth";
import { siteContent } from "../content/siteContent";
import GuestLogin from "../components/auth/GuestLogin";
import AuthShell from "../components/auth/AuthShell";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import { Field, Select } from "../components/ui/fields";
import usePageTitle from "../hooks/usePageTitle";

export default function LoginPage() {
  usePageTitle("Log in");
  const { login, isMockAuth } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [selectedUser, setSelectedUser] = useState("tier2");
  const [error, setError] = useState(null);
  const [showPrivacyInfo, setShowPrivacyInfo] = useState(false);

  // Check for error in URL params (from OAuth callback or tier restriction)
  useEffect(() => {
    const errorParam = searchParams.get("error");
    if (errorParam) {
      setError(errorParam);
    }
  }, [searchParams]);

  const handleLogin = async () => {
    try {
      setError(null);
      await login(selectedUser);
      navigate("/search");
    } catch (error) {
      console.error("Login failed:", error);
      setError("Login failed. Please try again.");
    }
  };

  if (!isMockAuth) {
    // Real Patreon OAuth
    return (
      <AuthShell>
        <h1 className="text-3xl font-bold mb-6">{siteContent.login.heading}</h1>

        {error && (
          <Alert tone="error" className="mb-6 text-left">
            <p className="font-bold text-lg mb-2">
              {siteContent.login.subscriptionError.title}
            </p>
            <p className="text-sm mb-3">{error}</p>
            <a
              href={siteContent.login.subscriptionError.patreonUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-lg transition-colors"
            >
              {siteContent.login.subscriptionError.ctaButton}
            </a>
            <div className="mt-3 text-xs">
              <p className="font-semibold mb-1">Available tiers:</p>
              <ul className="list-disc list-inside space-y-0.5">
                {siteContent.login.tiers.map((tier, idx) => (
                  <li key={idx}>
                    {tier.name} ({tier.price})
                  </li>
                ))}
              </ul>
            </div>
          </Alert>
        )}

        <p className="text-gray-600 dark:text-gray-400 mb-8">
          {siteContent.login.description}
        </p>
        <Button onClick={handleLogin} className="w-full">
          Login with Patreon
        </Button>

        <GuestLogin />

        {/* Privacy & Data Collection Information */}
        <div className="mt-6 border-t border-gray-200 dark:border-gray-700 pt-6">
          <button
            onClick={() => setShowPrivacyInfo(!showPrivacyInfo)}
            className="w-full flex items-center justify-between text-left text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
            aria-expanded={showPrivacyInfo}
          >
            <span>{siteContent.login.privacyInfo.toggleHeading}</span>
            <svg
              className={`w-5 h-5 transform transition-transform ${
                showPrivacyInfo ? "rotate-180" : ""
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </button>

          {showPrivacyInfo && (
            <div className="mt-4 space-y-4 text-sm text-gray-600 dark:text-gray-400 text-left">
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  {siteContent.login.privacyInfo.oauthScopes.heading}
                </h3>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  {siteContent.login.privacyInfo.oauthScopes.scopes.map(
                    (scope, idx) => (
                      <li key={idx}>
                        <span className="font-medium text-gray-800 dark:text-gray-200">
                          {scope.name}
                        </span>{" "}
                        - {scope.description}
                      </li>
                    ),
                  )}
                </ul>
              </div>

              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  {siteContent.login.privacyInfo.dataStorage.heading}
                </h3>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  {siteContent.login.privacyInfo.dataStorage.items.map(
                    (item, idx) => (
                      <li key={idx}>{item}</li>
                    ),
                  )}
                </ul>
                <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 italic">
                  {siteContent.login.privacyInfo.dataStorage.note}
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  {siteContent.login.privacyInfo.whyNeeded.heading}
                </h3>
                <p className="mb-2">
                  {siteContent.login.privacyInfo.whyNeeded.description}
                </p>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  {siteContent.login.privacyInfo.whyNeeded.features.map(
                    (feature, idx) => (
                      <li key={idx}>{feature}</li>
                    ),
                  )}
                </ul>
              </div>

              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  {siteContent.login.privacyInfo.privacySecurity.heading}
                </h3>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  {siteContent.login.privacyInfo.privacySecurity.points.map(
                    (point, idx) => (
                      <li key={idx}>
                        {point.prefix && `${point.prefix} `}
                        {point.label && (
                          <span className="font-medium text-gray-800 dark:text-gray-200">
                            {point.label}
                          </span>
                        )}
                        {point.label && point.description && " "}
                        {point.description}
                        {point.link && (
                          <>
                            {" "}
                            <a
                              href={point.link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                            >
                              {point.link.text}
                            </a>
                          </>
                        )}
                      </li>
                    ),
                  )}
                </ul>
              </div>

              <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  {siteContent.login.privacyInfo.disclaimer}
                </p>
              </div>
            </div>
          )}
        </div>
      </AuthShell>
    );
  }

  // Mock authentication UI
  const mockUsers = mockAuth.getAvailableUsers();

  const mockUser = mockAuth.getMockUser(selectedUser);

  return (
    <AuthShell className="">
      <Alert tone="warning" className="mb-6">
        <p className="font-semibold">
          {siteContent.login.mockAuth.banner.title}
        </p>
        <p className="text-sm">
          {siteContent.login.mockAuth.banner.description}
        </p>
      </Alert>

      <h1 className="text-3xl font-bold mb-6 text-center">
        {siteContent.login.heading}
      </h1>

      <div className="space-y-4">
        <Field label={siteContent.login.mockAuth.selectLabel}>
          {(id) => (
            <Select
              id={id}
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
            >
              {mockUsers.map((userType) => {
                const user = mockAuth.getMockUser(userType);
                return (
                  <option key={userType} value={userType}>
                    {user.patreon_username} (Tier {user.tier}, {user.role})
                  </option>
                );
              })}
            </Select>
          )}
        </Field>

        <div className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-4 rounded-lg">
          <h2 className="font-semibold mb-2">
            {siteContent.login.mockAuth.detailsHeading}
          </h2>
          <dl className="text-sm space-y-1 text-gray-700 dark:text-gray-300">
            {[
              ["Username", mockUser.patreon_username],
              ["Tier", mockUser.tier],
              ["Role", mockUser.role],
            ].map(([k, v]) => (
              <div key={k} className="flex gap-1">
                <dt className="font-medium text-gray-900 dark:text-gray-100">
                  {k}:
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        {error && <Alert tone="error">{error}</Alert>}

        <Button onClick={handleLogin} className="w-full">
          Login as {mockUser.patreon_username}
        </Button>
      </div>

      <GuestLogin />

      <div className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400">
        <p>{siteContent.login.mockAuth.footer}</p>
      </div>
    </AuthShell>
  );
}
