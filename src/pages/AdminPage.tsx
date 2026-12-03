
import { useCallback, useEffect, useState } from "react";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://quest-master-website.onrender.com";

function getAuthHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("questmaster_token");

  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
}

type Ticket = {
  id: number;
  subject: string;
  category: string;
  message: string;
  status: "open" | "in_progress" | "resolved";
  created_at: string;
  user_id?: string;
  user_name?: string;
};

type Reply = {
  id: number;
  ticket_id: number;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  message: string;
  created_at: string;
};

export default function AdminPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [replyMessage, setReplyMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [repliesLoading, setRepliesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/admin/tickets`, {
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error("Could not load tickets.");
      }

      const data = await response.json();
      const ticketList = data.tickets ?? data;
      setTickets(ticketList);

      if (selectedTicket) {
        const updated = ticketList.find(
          (ticket: Ticket) => ticket.id === selectedTicket.id
        );

        if (updated) {
          setSelectedTicket(updated);
        } else {
          setSelectedTicket(null);
          setReplies([]);
        }
      }
    } catch {
      setError("Tickets load nahi ho paaye. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [selectedTicket]);

  const loadReplies = useCallback(async (ticketId: number) => {
    setRepliesLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/admin/tickets/${ticketId}/replies`,
        {
          headers: getAuthHeaders(),
        }
      );

      if (!response.ok) {
        throw new Error("Could not load replies.");
      }

      const data = await response.json();
      setReplies(data.replies ?? data);
    } catch {
      setError("Reply history load nahi ho paayi.");
    } finally {
      setRepliesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function openTicket(ticket: Ticket) {
    setSelectedTicket(ticket);
    setReplies([]);
    setReplyMessage("");
    await loadReplies(ticket.id);
  }

  async function updateStatus(
    id: number,
    status: Ticket["status"]
  ) {
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/api/admin/tickets/${id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify({ status }),
        }
      );

      if (!response.ok) {
        throw new Error("Status update failed.");
      }

      setSuccess("Ticket status updated.");
      await loadTickets();
    } catch {
      setError("Status update nahi hua. Please try again.");
    }
  }

  async function sendReply() {
    if (!selectedTicket || !replyMessage.trim()) return;

    setSending(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/api/admin/tickets/${selectedTicket.id}/replies`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify({ message: replyMessage.trim() }),
        }
      );

      if (!response.ok) {
        throw new Error("Reply failed.");
      }

      setReplyMessage("");
      setSuccess("Reply sent successfully.");
      await loadReplies(selectedTicket.id);
    } catch {
      setError("Reply send nahi ho paaya. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function deleteTicket(ticket: Ticket) {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete ticket #${ticket.id}? This will also delete its reply history.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/api/admin/tickets/${ticket.id}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      if (!response.ok) {
        throw new Error("Delete failed.");
      }

      if (selectedTicket?.id === ticket.id) {
        setSelectedTicket(null);
        setReplies([]);
      }

      setSuccess(`Ticket #${ticket.id} deleted.`);
      await loadTickets();
    } catch {
      setError("Ticket delete nahi hua. Please try again.");
    }
  }

  function statusLabel(status: Ticket["status"]) {
    if (status === "in_progress") return "In Progress";
    if (status === "resolved") return "Resolved";
    return "Open";
  }

  function statusStyle(status: Ticket["status"]) {
    if (status === "resolved") {
      return "bg-green-500/10 text-green-400 border-green-500/20";
    }
    if (status === "in_progress") {
      return "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";
    }
    return "bg-blue-500/10 text-blue-400 border-blue-500/20";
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
            disabled={loading}
            className="rounded-lg bg-purple-600 px-5 py-2 hover:bg-purple-700 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh Tickets"}
          </button>
        </div>

        {error && (
          <p className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-red-300">
            {error}
          </p>
        )}

        {success && (
          <p className="mb-4 rounded-lg border border-green-500/20 bg-green-500/10 p-4 text-green-300">
            {success}
          </p>
        )}

        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-gray-400">Total Tickets</p>
            <p className="mt-1 text-2xl font-bold">{tickets.length}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-gray-400">Open Tickets</p>
            <p className="mt-1 text-2xl font-bold">
              {tickets.filter((ticket) => ticket.status === "open").length}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-gray-400">In Progress</p>
            <p className="mt-1 text-2xl font-bold">
              {tickets.filter((ticket) => ticket.status === "in_progress").length}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <section className="space-y-4 lg:col-span-2">
            <h2 className="text-xl font-semibold">Support Tickets</h2>

            {loading ? (
              <p className="text-gray-400">Loading tickets...</p>
            ) : tickets.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center text-gray-400">
                No support tickets found.
              </div>
            ) : (
              tickets.map((ticket) => (
                <article
                  key={ticket.id}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    selectedTicket?.id === ticket.id
                      ? "border-purple-500 bg-purple-500/10"
                      : "border-white/10 bg-white/5 hover:border-purple-500/50"
                  }`}
                  onClick={() => openTicket(ticket)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold">
                        {ticket.subject}
                      </h3>
                      <p className="mt-1 text-xs text-gray-400">
                        #{ticket.id} · {ticket.category}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2 py-1 text-xs ${statusStyle(ticket.status)}`}
                    >
                      {statusLabel(ticket.status)}
                    </span>
                  </div>

                  <p className="mt-3 line-clamp-2 text-sm text-gray-400">
                    {ticket.message}
                  </p>

                  <p className="mt-3 text-xs text-gray-500">
                    {new Date(ticket.created_at).toLocaleString()}
                  </p>
                </article>
              ))
            )}
          </section>

          <section className="lg:col-span-3">
            {!selectedTicket ? (
              <div className="flex min-h-64 items-center justify-center rounded-xl border border-white/10 bg-white/5 p-8 text-center text-gray-400">
                Select a ticket to view its details and reply.
              </div>
            ) : (
              <div className="rounded-xl border border-white/10 bg-white/5 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-purple-400">
                      TICKET #{selectedTicket.id}
                    </p>
                    <h2 className="mt-1 text-2xl font-bold break-words">
                      {selectedTicket.subject}
                    </h2>
                    <p className="mt-1 text-sm text-gray-400">
                      {selectedTicket.category}
                    </p>
                    {selectedTicket.user_name && (
                      <p className="mt-1 text-sm text-gray-400">
                        Submitted by: {selectedTicket.user_name}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => deleteTicket(selectedTicket)}
                    className="rounded-lg border border-red-500/30 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10"
                  >
                    Delete Ticket
                  </button>
                </div>

                <div className="mt-5 rounded-lg border border-white/10 bg-[#11111b] p-4">
                  <p className="mb-2 text-sm font-semibold text-gray-300">
                    Original Message
                  </p>
                  <p className="whitespace-pre-wrap break-words text-gray-300">
                    {selectedTicket.message}
                  </p>
                  <p className="mt-3 text-xs text-gray-500">
                    {new Date(selectedTicket.created_at).toLocaleString()}
                  </p>
                </div>

                <div className="mt-5">
                  <label className="mb-2 block text-sm font-semibold text-gray-300">
                    Ticket Status
                  </label>
                  <select
                    value={selectedTicket.status}
                    onChange={(event) =>
                      updateStatus(
                        selectedTicket.id,
                        event.target.value as Ticket["status"]
                      )
                    }
                    className="w-full rounded-lg border border-white/10 bg-[#171722] px-3 py-3 text-white"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved / Closed</option>
                  </select>
                </div>

                <div className="mt-7">
                  <h3 className="mb-4 text-lg font-semibold">
                    Conversation History
                  </h3>

                  {repliesLoading ? (
                    <p className="text-sm text-gray-400">
                      Loading conversation...
                    </p>
                  ) : replies.length === 0 ? (
                    <p className="rounded-lg bg-[#11111b] p-4 text-sm text-gray-400">
                      No replies yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {replies.map((reply) => (
                        <div
                          key={reply.id}
                          className={`rounded-lg border p-4 ${
                            reply.sender_role === "admin"
                              ? "border-purple-500/20 bg-purple-500/10"
                              : "border-white/10 bg-[#11111b]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold">
                              {reply.sender_name || "User"}
                              <span className="ml-2 text-xs text-purple-300">
                                {reply.sender_role === "admin"
                                  ? "ADMIN"
                                  : "USER"}
                              </span>
                            </p>
                            <p className="text-xs text-gray-500">
                              {new Date(reply.created_at).toLocaleString()}
                            </p>
                          </div>
                          <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-300">
                            {reply.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 border-t border-white/10 pt-5">
                  <h3 className="mb-3 font-semibold">Send a Reply</h3>

                  {selectedTicket.status === "resolved" ? (
                    <p className="rounded-lg bg-yellow-500/10 p-4 text-sm text-yellow-300">
                      This ticket is resolved. Reopen it to send another reply.
                    </p>
                  ) : (
                    <>
                      <textarea
                        value={replyMessage}
                        onChange={(event) =>
                          setReplyMessage(event.target.value)
                        }
                        rows={4}
                        maxLength={5000}
                        placeholder="Write your response..."
                        className="w-full resize-y rounded-lg border border-white/10 bg-[#11111b] p-4 text-white outline-none focus:border-purple-500"
                      />

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-gray-500">
                          {replyMessage.length}/5000
                        </span>
                        <button
                          onClick={sendReply}
                          disabled={sending || !replyMessage.trim()}
                          className="rounded-lg bg-purple-600 px-5 py-2 font-medium hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {sending ? "Sending..." : "Send Reply"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
