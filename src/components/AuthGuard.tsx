
import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://quest-master-website.onrender.com";

type AuthUser = {
  id: string;
  username: string;
  globalName: string;
  avatar: string | null;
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

    async function checkAuthentication() {
      const token = sessionStorage.getItem(
        "questmaster_token"
      );

      if (!token) {
        if (active) setStatus("denied");
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/api/auth/me`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        if (!response.ok) {
          throw new Error("Login check failed");
        }

        const data =
          (await response.json()) as AuthResponse;

        if (!active) return;

        const permitted =
          data.authenticated &&
          data.user &&
          (role === "admin"
            ? data.user.isAdmin === true &&
              data.user.role === "admin"
            : data.user.role === "user" &&
              data.user.isAdmin === false);

        if (permitted) {
          sessionStorage.setItem(
            "questmaster_user",
            JSON.stringify(data.user)
          );

          setStatus("allowed");
        } else {
          setStatus("denied");
        }
      } catch (error) {
        console.error("Authentication check failed:", error);

        sessionStorage.removeItem("questmaster_token");
        sessionStorage.removeItem("questmaster_user");

        if (active) setStatus("denied");
      }
    }

    checkAuthentication();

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
