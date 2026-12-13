import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.config?.url === "/api/auth/guest") {
      // Wrong guest password (401) or too many tries (429): the login form shows it
    } else if (error.response?.status === 401) {
      // Unauthorized - clear token and redirect to login
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    } else if (
      error.response?.status === 403 &&
      error.response?.data?.detail?.startsWith("Guests can't")
    ) {
      // A guest asked for something only patrons can do: leave the session alone
    } else if (error.response?.status === 403) {
      // Forbidden - likely tier restriction
      const errorMessage =
        error.response?.data?.detail ||
        "Your subscription is required to access this site. Please renew your VAMA Patreon subscription.";
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = `/login?error=${encodeURIComponent(errorMessage)}`;
    }
    return Promise.reject(error);
  },
);

// Auth API
export const authAPI = {
  login: () => {
    window.location.href = `${API_URL}/api/auth/login`;
  },

  guestLogin: (password) => api.post("/api/auth/guest", { password }),

  getCurrentUser: () => api.get("/api/auth/me"),

  logout: async () => {
    // Tell the server while the token is still attached, then forget it
    try {
      await api.post("/api/auth/logout");
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
  },
};

export default api;
