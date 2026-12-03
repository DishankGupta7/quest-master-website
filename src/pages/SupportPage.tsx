
import { useState, useEffect, useCallback, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  HelpCircle,
  MessageSquare,
  Ticket,
  Send,
  CheckCircle,
  AlertCircle,
  LogIn,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";
import { Card, SectionHeading, Button } from "../components/UI";

const API_URL = "https://quest-master-website.onrender.com";

function getAuthHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("questmaster_token");

  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
}

type TicketStatus = "open" | "in_progress" | "resolved";

type SupportTicket = {
  id: number;
  subject: string;
  category: string;
  message: string;
  status: TicketStatus;
  created_at: string;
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

const faqs = [
  {
    question: "What is Quest Master?",
    answer:
      "Quest Master is a Discord bot focused on quests, economy, rewards, XP and community progression.",
  },
  {
    question: "How do I view bot commands?",
    answer:
      "Visit the Commands page to explore the documented bot commands.",
  },
  {
    question: "How can I contact support?",
    answer:
      "Create a support ticket using the form above. Our support team can review your request.",
  },
  {
    question: "Can I manage my server using the dashboard?",
    answer:
      "Discord login and live server configuration are being developed.",
  },
];

export default function SupportPage() {
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("General");
  const [message, setMessage] = useState("");
  const [replyMessage, setReplyMessage] = useState("");

  const [loading, setLoading] = useState(false);
  const [replyLoading, setReplyLoading] = useState(false);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [repliesLoading, setRepliesLoading] = useState(false);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const [isAdmin, setIsAdmin] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] =
    useState<SupportTicket | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);

  const loadTickets = useCallback(async () => {
    setTicketsLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/my/tickets`, {
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error("Could not load your tickets.");
      }

      const data = await response.json();
      const ticketList = data.tickets ?? data;

      setTickets(ticketList);

      if (selectedTicket) {
        const updated = ticketList.find(
          (ticket: SupportTicket) => ticket.id === selectedTicket.id
        );

        if (updated) {
          setSelectedTicket(updated);
        } else {
          setSelectedTicket(null);
          setReplies([]);
        }
      }
    } catch {
      setError("Your tickets load nahi ho paaye. Please try again.");
    } finally {
      setTicketsLoading(false);
    }
  }, [selectedTicket]);

  const loadReplies = useCallback(async (ticketId: number) => {
    setRepliesLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/my/tickets/${ticketId}/replies`,
        {
          headers: getAuthHeaders(),
        }
      );

      if (!response.ok) {
        throw new Error("Could not load conversation.");
      }

      const data = await response.json();
      setReplies(data.replies ?? data);
    } catch {
      setError("Conversation load nahi ho paayi. Please try again.");
    } finally {
      setRepliesLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const token = sessionStorage.getItem("questmaster_token");

    if (!token) {
      setAuthenticated(false);
      setIsAdmin(false);
      setAuthLoading(false);
      return;
    }

    fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Authentication check failed");
        }
        return response.json();
      })
      .then(async (data) => {
        if (!active) return;

        const loggedIn = data.authenticated === true && !!data.user;

        setAuthenticated(loggedIn);
        setIsAdmin(loggedIn && data.user?.isAdmin === true);

        if (loggedIn) {
          sessionStorage.setItem(
            "questmaster_user",
            JSON.stringify(data.user)
          );

          const response = await fetch(`${API_URL}/api/my/tickets`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (!response.ok) {
            throw new Error("Could not load tickets.");
          }

          const ticketData = await response.json();

          if (active) {
            setTickets(ticketData.tickets ?? ticketData);
          }
        } else {
          sessionStorage.removeItem("questmaster_token");
          sessionStorage.removeItem("questmaster_user");
        }
      })
      .catch(() => {
        if (active) {
          sessionStorage.removeItem("questmaster_token");
          sessionStorage.removeItem("questmaster_user");
          setAuthenticated(false);
          setIsAdmin(false);
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccess("");
    setError("");

    if (!authenticated) {
      setError("Please login with Discord before submitting a ticket.");
      return;
    }

    if (subject.trim().length < 4 || message.trim().length < 10) {
      setError(
        "Subject must be at least 4 characters and message at least 10."
      );
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/tickets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          subject: subject.trim(),
          category,
          message: message.trim(),
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.message || "Ticket could not be submitted.");
      }

      setSuccess(result.message || "Your ticket has been submitted.");
      setSubject("");
      setCategory("General");
      setMessage("");

      await loadTickets();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unknown error occurred."
      );
    } finally {
      setLoading(false);
    }
  }

  async function openTicket(ticket: SupportTicket) {
    setSelectedTicket(ticket);
    setReplies([]);
    setReplyMessage("");
    setSuccess("");
    await loadReplies(ticket.id);
  }

  async function sendReply() {
    if (!selectedTicket || !replyMessage.trim()) return;

    setReplyLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/api/my/tickets/${selectedTicket.id}/replies`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify({
            message: replyMessage.trim(),
          }),
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Reply could not be sent.");
      }

      setReplyMessage("");
      setSuccess("Your reply has been sent.");

      await loadReplies(selectedTicket.id);
      await loadTickets();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Reply send nahi ho paaya."
      );
    } finally {
      setReplyLoading(false);
    }
  }

  function statusLabel(status: TicketStatus) {
    if (status === "in_progress") return "In Progress";
    if (status === "resolved") return "Resolved";
    return "Open";
  }

  function statusStyle(status: TicketStatus) {
    if (status === "resolved") {
      return "border-green-500/20 bg-green-500/10 text-green-400";
    }

    if (status === "in_progress") {
      return "border-yellow-500/20 bg-yellow-500/10 text-yellow-300";
    }

    return "border-blue-500/20 bg-blue-500/10 text-blue-300";
  }

  return (
    <div className="min-h-screen px-5 py-20">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="We're here to help"
          title="Quest Master Support"
          description="Create a support ticket and get help with Quest Master."
        />

        <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-xl bg-purple-500/15 p-3 text-purple-300">
                <Ticket size={25} />
              </div>
              <div>
                <h2 className="text-xl font-bold">Create a Ticket</h2>
                <p className="text-sm text-gray-400">
                  Tell us how we can help.
                </p>
              </div>
            </div>

            {authLoading ? (
              <p className="py-6 text-gray-400">
                Checking Discord login...
              </p>
            ) : !authenticated ? (
              <div className="rounded-xl border border-purple-500/20 bg-purple-500/10 p-6">
                <LogIn size={28} className="mb-3 text-purple-300" />
                <h3 className="text-lg font-bold">
                  Discord Login Required
                </h3>
                <p className="mt-2 text-sm leading-6 text-gray-400">
                  Please login with Discord before creating a support ticket.
                  Your ticket will be linked to your account.
                </p>
                <Link
                  to="/login"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white hover:bg-purple-500"
                >
                  <LogIn size={17} />
                  Login with Discord
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Subject
                  </label>
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="What do you need help with?"
                    maxLength={100}
                    required
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none focus:border-purple-400"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#171020] px-4 py-3 text-white outline-none focus:border-purple-400"
                  >
                    <option>General</option>
                    <option>Technical Issue</option>
                    <option>Bug Report</option>
                    <option>Account Help</option>
                    <option>Other</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Message
                  </label>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Explain your issue in detail..."
                    rows={6}
                    maxLength={3000}
                    required
                    className="w-full resize-y rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none focus:border-purple-400"
                  />
                  <p className="mt-1 text-right text-xs text-gray-500">
                    {message.length}/3000
                  </p>
                </div>

                {success && (
                  <div className="flex items-center gap-2 rounded-xl border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-300">
                    <CheckCircle size={18} />
                    {success}
                  </div>
                )}

                {error && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
                    <AlertCircle size={18} />
                    {error}
                  </div>
                )}

                <Button type="submit" loading={loading} className="w-full">
                  <Send size={17} />
                  Submit Ticket
                </Button>
              </form>
            )}
          </Card>

          <div className="space-y-5 lg:col-span-2">
            <Card>
              <div className="mb-4 w-fit rounded-xl bg-purple-500/15 p-3 text-purple-300">
                <MessageSquare size={24} />
              </div>
              <h2 className="text-lg font-bold">Support Tickets</h2>
              <p className="mt-2 text-sm leading-7 text-gray-400">
                Track your tickets and communicate directly with the Quest
                Master support team.
              </p>
            </Card>

            <Card>
              <div className="mb-4 w-fit rounded-xl bg-yellow-400/10 p-3 text-yellow-300">
                <Mail size={24} />
              </div>
              <h2 className="text-lg font-bold">Need Help?</h2>
              <p className="mt-2 text-sm leading-7 text-gray-400">
                Include clear details about your issue so the support team can
                understand it.
              </p>
            </Card>
          </div>
        </div>

        {authenticated && (
          <section className="mx-auto mt-14 max-w-5xl">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">My Support Tickets</h2>
                <p className="mt-1 text-sm text-gray-400">
                  View your tickets and support conversations.
                </p>
              </div>

              <button
                onClick={loadTickets}
                disabled={ticketsLoading}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm hover:border-purple-400 disabled:opacity-50"
              >
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>

            {ticketsLoading ? (
              <p className="py-8 text-gray-400">Loading your tickets...</p>
            ) : tickets.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
                <Ticket size={32} className="mx-auto mb-3 text-purple-300" />
                <h3 className="font-bold">No tickets yet</h3>
                <p className="mt-2 text-sm text-gray-400">
                  Submit your first support ticket using the form above.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-3">
                  {tickets.map((ticket) => (
                    <button
                      key={ticket.id}
                      onClick={() => openTicket(ticket)}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        selectedTicket?.id === ticket.id
                          ? "border-purple-500 bg-purple-500/10"
                          : "border-white/10 bg-white/5 hover:border-purple-500/50"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold">{ticket.subject}</h3>
                        <span
                          className={`rounded-full border px-2 py-1 text-xs ${statusStyle(ticket.status)}`}
                        >
                          {statusLabel(ticket.status)}
                        </span>
                      </div>

                      <p className="mt-2 text-xs text-gray-400">
                        Ticket #{ticket.id} · {ticket.category}
                      </p>

                      <p className="mt-2 text-xs text-gray-500">
                        {new Date(ticket.created_at).toLocaleString()}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 p-5">
                  {!selectedTicket ? (
                    <div className="flex min-h-56 items-center justify-center text-center text-sm text-gray-400">
                      Select a ticket to view its conversation.
                    </div>
                  ) : (
                    <>
                      <div className="mb-5 border-b border-white/10 pb-4">
                        <button
                          onClick={() => {
                            setSelectedTicket(null);
                            setReplies([]);
                          }}
                          className="mb-3 inline-flex items-center gap-2 text-xs text-gray-400 hover:text-white"
                        >
                          <ArrowLeft size={14} />
                          Back to tickets
                        </button>

                        <h3 className="break-words text-xl font-bold">
                          {selectedTicket.subject}
                        </h3>

                        <p className="mt-1 text-xs text-gray-400">
                          Ticket #{selectedTicket.id} · {selectedTicket.category}
                        </p>

                        <span
                          className={`mt-3 inline-flex rounded-full border px-3 py-1 text-xs ${statusStyle(selectedTicket.status)}`}
                        >
                          {statusLabel(selectedTicket.status)}
                        </span>
                      </div>

                      <div className="mb-5 rounded-lg border border-white/10 bg-[#11111b] p-4">
                        <p className="mb-2 text-xs font-bold text-purple-300">
                          YOUR ORIGINAL MESSAGE
                        </p>
                        <p className="whitespace-pre-wrap break-words text-sm text-gray-300">
                          {selectedTicket.message}
                        </p>
                        <p className="mt-3 text-xs text-gray-500">
                          {new Date(selectedTicket.created_at).toLocaleString()}
                        </p>
                      </div>

                      <h4 className="mb-3 font-semibold">
                        Conversation
                      </h4>

                      {repliesLoading ? (
                        <p className="py-5 text-sm text-gray-400">
                          Loading conversation...
                        </p>
                      ) : replies.length === 0 ? (
                        <p className="rounded-lg bg-[#11111b] p-4 text-sm text-gray-400">
                          No replies yet. Our support team will respond here.
                        </p>
                      ) : (
                        <div className="max-h-96 space-y-3 overflow-y-auto">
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
                                <p className="text-sm font-semibold">
                                  {reply.sender_name || "Support"}
                                  <span className="ml-2 text-xs text-purple-300">
                                    {reply.sender_role === "admin"
                                      ? "SUPPORT TEAM"
                                      : "YOU"}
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

                      <div className="mt-5 border-t border-white/10 pt-5">
                        {selectedTicket.status === "resolved" ? (
                          <p className="rounded-lg border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300">
                            This ticket is resolved. Contact the support team
                            if you need it reopened.
                          </p>
                        ) : (
                          <>
                            <label className="mb-2 block text-sm font-semibold">
                              Send a Reply
                            </label>

                            <textarea
                              value={replyMessage}
                              onChange={(e) => setReplyMessage(e.target.value)}
                              rows={3}
                              maxLength={5000}
                              placeholder="Write your message..."
                              className="w-full resize-y rounded-lg border border-white/10 bg-[#11111b] p-3 text-sm text-white outline-none focus:border-purple-400"
                            />

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                              <span className="text-xs text-gray-500">
                                {replyMessage.length}/5000
                              </span>

                              <button
                                onClick={sendReply}
                                disabled={replyLoading || !replyMessage.trim()}
                                className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-bold hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Send size={15} />
                                {replyLoading ? "Sending..." : "Send Reply"}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {(error || success) && (
              <div
                className={`mt-5 flex items-center gap-2 rounded-xl border p-3 text-sm ${
                  error
                    ? "border-red-500/20 bg-red-500/10 text-red-300"
                    : "border-green-500/20 bg-green-500/10 text-green-300"
                }`}
              >
                {error ? (
                  <AlertCircle size={18} />
                ) : (
                  <CheckCircle size={18} />
                )}
                {error || success}
              </div>
            )}
          </section>
        )}

        {isAdmin && (
          <div className="mx-auto mt-10 max-w-5xl rounded-2xl border border-yellow-400/20 bg-yellow-400/5 p-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold text-yellow-300">
                  Admin Ticket Management
                </h2>
                <p className="mt-1 text-sm text-gray-400">
                  Review and manage submitted support tickets.
                </p>
              </div>

              <Link
                to="/admin"
                className="rounded-xl bg-yellow-400 px-5 py-3 text-sm font-bold text-black transition hover:bg-yellow-300"
              >
                Manage Tickets
              </Link>
            </div>
          </div>
        )}

        <section className="mx-auto mt-20 max-w-3xl">
          <SectionHeading
            eyebrow="FAQ"
            title="Frequently Asked Questions"
            description="Quick answers to common questions."
          />

          <div className="space-y-4">
            {faqs.map((faq) => (
              <Card key={faq.question}>
                <div className="flex items-start gap-3">
                  <HelpCircle
                    size={21}
                    className="mt-1 shrink-0 text-purple-300"
                  />
                  <div>
                    <h3 className="font-bold">{faq.question}</h3>
                    <p className="mt-2 text-sm leading-7 text-gray-400">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
