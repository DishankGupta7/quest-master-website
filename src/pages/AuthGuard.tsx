import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://quest-master-website.onrender.com";

type AuthUser = {
  role: "user" | "admin";
  isAdmin: boolean;
};

type AuthResponse = {
  authenticated: boolean;
  user: AuthUser | null;
};

export default function AuthGuard({
  children,
  role,
}: {
  children: ReactNode;
  role: "user" | "admin";
}) {
  const [status, setStatus] = useState<
    "loading" | "allowed" | "denied"
  >("loading");

  useEffect(() => {
    let active = true;

    fetch(`${API_URL}/api/auth/me`, {
      credentials: "include",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Unable to verify login");
        }
        return response.json() as Promise<AuthResponse>;
      })
      .then((data) => {
        if (!active) return;

        const permitted =
          data.authenticated &&
          data.user &&
          (role === "admin"
            ? data.user.isAdmin === true
            : data.user.role === "user");

        setStatus(permitted ? "allowed" : "denied");
      })
      .catch(() => {
        if (active) setStatus("denied");
      });

    return () => {
      active = false;
    };
  }, [role]);

  if (status === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-gray-400">
        Checking your login...
      </div>
    );
  }

  if (status === "denied") {
    return (
      <Navigate
        to={role === "admin" ? "/admin/login" : "/login"}
        replace
      />
    );
  }

  return <>{children}</>;
}
