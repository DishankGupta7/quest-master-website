
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

const API_URL = "https://quest-master-website.onrender.com";
const LOGO =
  "https://raw.githubusercontent.com/DishankGupta7/quest-master-website/main/Assets/IMG-20261201-WA0086.jpg";

const links = [
  { name: "Home", path: "/" },
  { name: "Features", path: "/features" },
  { name: "Commands", path: "/commands" },
  { name: "Statistics", path: "/stats" },
  { name: "Support", path: "/support" }
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const token = sessionStorage.getItem("questmaster_token");

    if (!token) {
      setAuthenticated(false);
      setIsAdmin(false);
      return;
    }

    fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Login check failed");
        }
        return response.json();
      })
      .then((data) => {
        if (!active) return;

        if (data.authenticated === true && data.user) {
          setAuthenticated(true);
          setIsAdmin(data.user.isAdmin === true);
          sessionStorage.setItem(
            "questmaster_user",
            JSON.stringify(data.user)
          );
        } else {
          sessionStorage.removeItem("questmaster_token");
          sessionStorage.removeItem("questmaster_user");
          setAuthenticated(false);
          setIsAdmin(false);
        }
      })
      .catch(() => {
        if (!active) return;

        sessionStorage.removeItem("questmaster_token");
        sessionStorage.removeItem("questmaster_user");
        setAuthenticated(false);
        setIsAdmin(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      const token = sessionStorage.getItem("questmaster_token");

      await fetch(`${API_URL}/api/auth/logout`, {
        method: "POST",
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
        credentials: "include"
      });
    } catch {
      // Local logout will still continue.
    } finally {
      sessionStorage.removeItem("questmaster_token");
      sessionStorage.removeItem("questmaster_user");

      setAuthenticated(false);
      setIsAdmin(false);
      setMenuOpen(false);
      setLoggingOut(false);
      navigate("/");
    }
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#090611]/90 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
        <Link to="/" className="flex items-center gap-3" onClick={closeMenu}>
          <img
            src={LOGO}
            alt="Quest Master Logo"
            className="h-10 w-10 rounded-xl object-cover"
          />

          <div>
            <span className="block text-lg font-extrabold tracking-wide">
              QUEST <span className="text-yellow-400">MASTER</span>
            </span>
            <span className="text-xs text-gray-400">
              Level up your community
            </span>
          </div>
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          {links.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={({ isActive }) =>
                `text-sm font-medium transition ${
                  isActive
                    ? "text-yellow-400"
                    : "text-gray-300 hover:text-white"
                }`
              }
            >
              {link.name}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {authenticated ? (
            <>
              {isAdmin ? (
                <Link
                  to="/admin"
                  className="rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold transition hover:bg-purple-500"
                >
                  Admin Panel
                </Link>
              ) : (
                <Link
                  to="/dashboard"
                  className="rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold transition hover:bg-purple-500"
                >
                  Dashboard
                </Link>
              )}

              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-xl border border-red-500/50 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-500/20 disabled:opacity-50"
              >
                {loggingOut ? "Logging out..." : "Logout"}
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl border border-purple-500/50 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-purple-600/20"
              >
                Login
              </Link>

              <Link
                to="/dashboard"
                className="rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold transition hover:bg-purple-500"
              >
                Dashboard
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="text-white md:hidden"
          aria-label="Toggle navigation"
        >
          {menuOpen ? <X size={25} /> : <Menu size={25} />}
        </button>
      </nav>

      {menuOpen && (
        <div className="border-t border-white/10 bg-[#100b1c] px-5 py-4 md:hidden">
          <div className="flex flex-col gap-4">
            {links.map((link) => (
              <NavLink
                key={link.path}
                to={link.path}
                onClick={closeMenu}
                className={({ isActive }) =>
                  `text-sm font-medium ${
                    isActive ? "text-yellow-400" : "text-gray-300"
                  }`
                }
              >
                {link.name}
              </NavLink>
            ))}

            {authenticated ? (
              <>
                <Link
                  to={isAdmin ? "/admin" : "/dashboard"}
                  onClick={closeMenu}
                  className="rounded-lg bg-purple-600 px-4 py-3 text-center font-bold"
                >
                  {isAdmin ? "Open Admin Panel" : "Open Dashboard"}
                </Link>

                <button
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="rounded-lg border border-red-500/50 px-4 py-3 text-center font-bold disabled:opacity-50"
                >
                  {loggingOut ? "Logging out..." : "Logout"}
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="rounded-lg border border-purple-500/50 px-4 py-3 text-center font-bold"
                >
                  Login
                </Link>

                <Link
                  to="/dashboard"
                  onClick={closeMenu}
                  className="rounded-lg bg-purple-600 px-4 py-3 text-center font-bold"
                >
                  Open Dashboard
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
