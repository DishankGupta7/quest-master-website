import { useCallback, useEffect, useState } from "react";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://quest-master-website.onrender.com";

type Ticket = {
  id: number;
  subject: string;
  category: string;
  message: string;
  status: "open" | "in_progress" | "resolved";
  created_at: string;
};

export default function AdminPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/admin/tickets`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Could not load tickets.");
      }

      const data = await response.json();
      setTickets(data.tickets ?? data);
    } catch {
      setError("Tickets load nahi ho paaye. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function updateStatus(
    id: number,
    status: Ticket["status"]
  ) {
    try {
      const response = await fetch(
        `${API_URL}/api/admin/tickets/${id}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );

      if (!response.ok) {
        throw new Error("Status update failed.");
      }

      await loadTickets();
    } catch {
      setError("Status update nahi hua. Please try again.");
    }
  }

  return (
    <main className="min-h-screen bg-[#0b0b12] px-4 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-purple-400">QUEST MASTER</p>
            <h1 className="text-3xl font-bold">Admin Dashboard</h1>
            <p className="mt-2 text-gray-400">
              Manage and respond to support tickets.
            </p>
          </div>

          <button
            onClick={loadTickets}
            className="rounded-lg bg-purple-600 px-5 py-2 hover:bg-purple-700"
          >
            Refresh Tickets
          </button>
        </div>

        {error && (
          <p className="mb-5 rounded-lg bg-red-500/10 p-4 text-red-300">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-gray-400">Loading tickets...</p>
        ) : tickets.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-white/5 p-8 text-center text-gray-400">
            No support tickets found.
          </div>
        ) : (
          <div className="space-y-5">
            {tickets.map((ticket) => (
              <article
                key={ticket.id}
                className="rounded-xl border border-white/10 bg-white/5 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold">
                      {ticket.subject}
                    </h2>
                    <p className="mt-1 text-sm text-gray-400">
                      Ticket #{ticket.id} · {ticket.category}
                    </p>
                  </div>

                  <select
                    value={ticket.status}
                    onChange={(event) =>
                      updateStatus(
                        ticket.id,
                        event.target.value as Ticket["status"]
                      )
                    }
                    className="rounded-lg border border-white/10 bg-[#171722] px-3 py-2 text-white"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>

                <p className="mt-4 whitespace-pre-wrap text-gray-300">
                  {ticket.message}
                </p>

                <p className="mt-4 text-xs text-gray-500">
                  Created: {new Date(ticket.created_at).toLocaleString()}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
