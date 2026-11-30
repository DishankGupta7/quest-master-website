
import { ShieldCheck, LockKeyhole, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://quest-master-website.onrender.com";

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-[75vh] items-center justify-center px-5 py-16">
      <div className="w-full max-w-md rounded-2xl border border-yellow-400/20 bg-white/[0.04] p-8">
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-yellow-400/15 text-yellow-300">
          <LockKeyhole size={28} />
        </div>

        <p className="text-xs font-bold uppercase tracking-[0.22em] text-yellow-300">
          Restricted Area
        </p>

        <h1 className="mt-2 text-3xl font-black">
          Admin Login
        </h1>

        <p className="mt-3 text-sm leading-6 text-gray-400">
          This login is reserved for the Quest Master administrator.
          Your Discord account will be verified by the backend.
        </p>

        <a
          href={`${API_URL}/auth/discord/admin`}
          className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-yellow-400 px-5 py-3 font-bold text-black transition hover:bg-yellow-300"
        >
          <ShieldCheck size={19} />
          Continue with Discord
        </a>

        <Link
          to="/login"
          className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-400 hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to login options
        </Link>
      </div>
    </div>
  );
}
