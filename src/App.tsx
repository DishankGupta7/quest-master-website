
import { useEffect, useState } from "react";
import {
  HashRouter,
  Routes,
  Route,
  useNavigate
} from "react-router-dom";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import AuthGuard from "./components/AuthGuard";

import HomePage from "./pages/HomePage";
import FeaturesPage from "./pages/FeaturesPage";
import CommandsPage from "./pages/CommandsPage";
import DashboardPage from "./pages/DashboardPage";
import StatsPage from "./pages/StatsPage";
import SupportPage from "./pages/SupportPage";

import LoginPage from "./pages/LoginPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import AdminPage from "./pages/AdminPage";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://quest-master-website.onrender.com";

function AuthCallbackPage() {
  const navigate = useNavigate();

  const [message, setMessage] = useState(
    "Completing your Discord login..."
  );

  useEffect(() => {
    let active = true;

    async function completeLogin() {
      const params = new URLSearchParams(
        window.location.search
      );

      const handoffCode = params.get("handoff");

      // Remove the one-time code from the visible URL.
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.hash}`
      );

      if (!handoffCode) {
        if (active) {
          setMessage("Login code is missing. Please try again.");
        }
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/api/auth/exchange`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              code: handoffCode
            })
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success || !data.token) {
          throw new Error(
            data.error || "Could not complete Discord login."
          );
        }

        if (!active) return;

        sessionStorage.setItem(
          "questmaster_token",
          data.token
        );

        sessionStorage.setItem(
          "questmaster_user",
          JSON.stringify(data.user)
        );

        if (data.user?.role === "admin") {
          navigate("/admin", { replace: true });
        } else {
          navigate("/dashboard", { replace: true });
        }
      } catch (error) {
        console.error("Login callback error:", error);

        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Login failed. Please try again."
          );
        }
      }
    }

    completeLogin();

    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-5 h-10 w-10 animate-spin rounded-full border-4 border-purple-500 border-t-transparent" />

      <h1 className="mb-2 text-2xl font-bold text-white">
        Discord Authentication
      </h1>

      <p className="max-w-md text-gray-400">
        {message}
      </p>
    </div>
  );
}

function App() {
  return (
    <HashRouter>
      <div className="min-h-screen bg-midnight text-white">
        <Navbar />

        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/commands" element={<CommandsPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/support" element={<SupportPage />} />

            <Route
              path="/auth/callback"
              element={<AuthCallbackPage />}
            />

            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/admin/login"
              element={<AdminLoginPage />}
            />

            <Route
              path="/dashboard"
              element={
                <AuthGuard role="user">
                  <DashboardPage />
                </AuthGuard>
              }
            />

            <Route
              path="/admin"
              element={
                <AuthGuard role="admin">
                  <AdminPage />
                </AuthGuard>
              }
            />
          </Routes>
        </main>

        <Footer />
      </div>
    </HashRouter>
  );
}

export default App;
