"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface TicketRow {
  id: number;
  ticket_code: string;
  category: string;
  priority: string;
  subject: string;
  description: string;
  status: string;
  admin_reply: string | null;
  created_at: string;
}

export default function MembersComplainPage() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [category, setCategory] = useState("GENERAL");
  const [priority, setPriority] = useState("NORMAL");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadTickets = useCallback(async () => {
    const res = await fetch("/api/tickets", { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    if (json.ok) setTickets(json.data.tickets || []);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/tickets", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.ok) setTickets(json.data.tickets || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, priority, subject, description }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setMsg({ ok: false, text: json.error || "Could not submit ticket." });
      } else {
        setMsg({ ok: true, text: `Ticket ${json.data.ticket.ticket_code} created!` });
        setSubject("");
        setDescription("");
        await loadTickets();
      }
    } catch {
      setMsg({ ok: false, text: "Network error." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-4xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-amber-300">
            <MessageSquare className="h-4 w-4" /> Support Desk
          </div>
          <h1 className="text-xl font-extrabold text-white">Submit a Support Ticket</h1>

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-300">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2 text-white outline-none"
                >
                  <option value="GENERAL">General Inquiry</option>
                  <option value="DEPOSIT">Deposit</option>
                  <option value="WITHDRAWAL">Withdrawal</option>
                  <option value="KYC">KYC Verification</option>
                  <option value="TRADING">Trading / Orders</option>
                  <option value="BUG">Technical Issue</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-300">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2 text-white outline-none"
                >
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-300">Subject</label>
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your request"
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-300">Description</label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include order ID, pair, or steps to reproduce..."
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>

            {msg && (
              <div
                className={`rounded-xl px-3 py-2 ${
                  msg.ok
                    ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                    : "border border-rose-500/35 bg-rose-500/15 text-rose-200"
                }`}
              >
                {msg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary-rm inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold"
            >
              <Send className="h-3.5 w-3.5" /> {submitting ? "Sending..." : "Submit Ticket"}
            </button>
          </form>
        </div>

        <div className="glass-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">Your Tickets</h2>
          <div className="space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="rounded-xl border border-white/10 bg-[#080812] p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-white">
                    <span className="font-mono-num text-amber-300 mr-2">{t.ticket_code}</span>
                    {t.subject}
                  </div>
                  <span className="rounded-lg bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                    {t.category} • {t.priority} • {t.status}
                  </span>
                </div>
                <p className="text-slate-300">{t.description}</p>
                {t.admin_reply && (
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-2.5 text-emerald-200">
                    <strong>Operations Reply:</strong> {t.admin_reply}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
