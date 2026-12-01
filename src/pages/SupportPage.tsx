
import { useState, useEffect, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  HelpCircle,
  MessageSquare,
  Ticket,
  Send,
  CheckCircle,
  AlertCircle,
  LogIn
} from "lucide-react";
import { Card, SectionHeading, Button } from "../components/UI";
import { api } from "../lib/api";

const API_URL = "https://quest-master-website.onrender.com";

const faqs = [
  {
    question: "What is Quest Master?",
    answer:
      "Quest Master is a Discord bot focused on quests, economy, rewards, XP and community progression."
  },
  {
    question: "How do I view bot commands?",
    answer:
      "Visit the Commands page to explore the documented bot commands."
  },
  {
    question: "How can I contact support?",
    answer:
      "Create a support ticket using the form above. Our support team can review your request."
  },
  {
    question: "Can I manage my server using the dashboard?",
    answer:
      "Discord login and live server configuration are being developed."
  }
];

export default function SupportPage() {
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("General");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;

    fetch(`${API_URL}/api/auth/me`, {
      credentials: "include"
    })
      .then((response) => {
        if (!response.ok) throw new Error("Authentication check failed");
        return response.json();
      })
      .then((data) => {
        if (!active) return;

        setAuthenticated(data.authenticated === true);
        setIsAdmin(
          data.authenticated === true &&
          data.user?.isAdmin === true
        );
      })
      .catch(() => {
        if (active) {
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
      setError("Subject must be at least 4 characters and message at least 10.");
      return;
    }

    setLoading(true);

    try {
      const result = await api.post<{ message?: string }>("/api/tickets", {
        subject: subject.trim(),
        category,
        message: message.trim()
      });

      setSuccess(result.message || "Your ticket has been submitted.");
      setSubject("");
      setCategory("General");
      setMessage("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unknown error occurred."
      );
    } finally {
      setLoading(false);
    }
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
                Login with Discord to create a ticket. You will be able to
                follow your support conversations once ticket tracking is connected.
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
