
import { LogIn, ShieldCheck, Users, Crown } from "lucide-react";
import { Link } from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://quest-master-website.onrender.com";

export default function LoginPage() {
  return (
    <div className="flex min-h-[75vh] items-center justify-center px-5 py-16">
      <div className="w-full max-w-4xl">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-500/20 text-yellow-400">
            <Crown size={30} />
          </div>

          <p className="text-sm font-bold uppercase tracking-[0.25em] text-purple-300">
            Quest Master
          </p>

          <h1 className="mt-3 text-3xl font-black sm:text-4xl">
            Welcome Back
          </h1>

          <p className="mt-3 text-gray-400">
            Choose your login type.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-7">
            <Users size={30} className="mb-5 text-indigo-300" />

            <h2 className="text-xl font-bold">User Login</h2>

            <p className="mt-2 text-sm leading-6 text-gray-400">
              Login with Discord to access your personal dashboard.
            </p>

            <a
              href={`${API_URL}/auth/discord`}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-bold hover:bg-indigo-500"
            >
              <LogIn size={18} />
              Continue with Discord
            </a>
          </section>

          <section className="rounded-2xl border border-yellow-400/20 bg-yellow-400/[0.04] p-7">
            <ShieldCheck size={30} className="mb-5 text-yellow-300" />

            <h2 className="text-xl font-bold">Admin Login</h2>

            <p className="mt-2 text-sm leading-6 text-gray-400">
              Restricted login for the Quest Master administrator.
            </p>

            <Link
              to="/admin/login"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-yellow-400/30 bg-yellow-400/10 px-5 py-3 font-bold text-yellow-200 hover:bg-yellow-400/20"
            >
              <ShieldCheck size={18} />
              Admin Sign In
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
