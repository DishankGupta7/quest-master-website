import { BrowserRouter, Routes, Route } from "react-router-dom";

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

function App() {
  return (
    <BrowserRouter basename="/quest-master-website">
      <div className="min-h-screen bg-midnight text-white">
        <Navbar />

        <main>
          <Routes>
            {/* Public Pages */}
            <Route path="/" element={<HomePage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/commands" element={<CommandsPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/support" element={<SupportPage />} />

            {/* Login Pages */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* User Dashboard */}
            <Route
              path="/dashboard"
              element={
                <AuthGuard role="user">
                  <DashboardPage />
                </AuthGuard>
              }
            />

            {/* Admin Dashboard */}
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
    </BrowserRouter>
  );
}

export default App;
