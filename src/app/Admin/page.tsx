"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, Database, RefreshCw, ShieldAlert, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";

interface AdminOverview {
  kycQueue: Array<Record<string, unknown>>;
  deposits: Array<Record<string, unknown>>;
  withdrawals: Array<Record<string, unknown>>;
  tickets: Array<Record<string, unknown>>;
  reconciliation: {
    ok: boolean;
    checkedCount: number;
    mismatches: number;
    rows: Array<{
      uid: number;
      email: string;
      walletType: string;
      walletTotal: number;
      ledgerTotal: number;
      diffTotal: number;
      balanced: boolean;
    }>;
  };
  telemetry: {
    market: {
      upstreamConnected: boolean;
      cacheHits: number;
      cacheMisses: number;
      tickCount: number;
      trackedPairs: number;
    };
    ws: {
      connectedClients: number;
      authenticatedUsersOnline: number;
      totalMessagesSent: number;
    };
  };
}

export default function AdminConsolePage() {
  const { user } = useRM();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<"RECON" | "KYC" | "DEPOSITS" | "WITHDRAWALS" | "TICKETS">("RECON");
  const [replyText, setReplyText] = useState<Record<number, string>>({});
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    if (json.ok) setData(json.data);
  }, []);

  useEffect(() => {
    if (user?.role !== "ADMIN") return;
    let active = true;
    fetch("/api/admin/overview", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.ok) setData(json.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  async function runAction(payload: Record<string, unknown>) {
    setActionMsg(null);
    const res = await fetch("/api/admin/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setActionMsg(`Action completed: ${JSON.stringify(json.data)}`);
      await loadOverview();
    } else {
      setActionMsg(`Error: ${json.error || "Action failed"}`);
    }
  }

  if (user && user.role !== "ADMIN") {
    return (
      <AppShell>
        <div className="p-8 max-w-xl mx-auto">
          <div className="glass-card rounded-3xl p-6 text-center space-y-3">
            <ShieldAlert className="h-10 w-10 text-amber-300 mx-auto" />
            <h1 className="text-lg font-extrabold text-white">Administrator Access Required</h1>
            <p className="text-xs text-slate-400">
              Sign in with the Demo Admin button on /Signin (`admin@rmwealth.com`) to inspect operations queues and
              ledger reconciliation.
            </p>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-6xl mx-auto space-y-5">
        {/* Telemetry Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="glass-card rounded-2xl p-4">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-emerald-400" /> Binance Upstream WS
            </div>
            <div className="mt-1 font-mono-num text-lg font-extrabold text-white">
              {data?.telemetry.market.upstreamConnected ? "CONNECTED" : "FALLBACK"}
            </div>
            <div className="text-[10px] text-slate-400">
              {data?.telemetry.market.tickCount ?? 0} frames processed
            </div>
          </div>

          <div className="glass-card rounded-2xl p-4">
            <div className="text-[11px] text-slate-400">WS Clients / Broadcasts</div>
            <div className="mt-1 font-mono-num text-lg font-extrabold text-violet-300">
              {data?.telemetry.ws.connectedClients ?? 0} live
            </div>
            <div className="text-[10px] text-slate-400">
              {data?.telemetry.ws.totalMessagesSent ?? 0} frames sent
            </div>
          </div>

          <div className="glass-card rounded-2xl p-4">
            <div className="text-[11px] text-slate-400">Cache Hits / Misses</div>
            <div className="mt-1 font-mono-num text-lg font-extrabold text-amber-300">
              {data?.telemetry.market.cacheHits ?? 0} / {data?.telemetry.market.cacheMisses ?? 0}
            </div>
            <div className="text-[10px] text-slate-400">Kline & Depth ring buffer</div>
          </div>

          <div className="glass-card rounded-2xl p-4">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-emerald-400" /> Ledger Reconciliation
            </div>
            <div className="mt-1 font-mono-num text-lg font-extrabold text-emerald-400">
              {data?.reconciliation.ok ? "100% BALANCED" : `${data?.reconciliation.mismatches} MISMATCH`}
            </div>
            <div className="text-[10px] text-slate-400">
              {data?.reconciliation.checkedCount ?? 0} wallets verified
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["RECON", "Ledger Auditor"],
                ["KYC", `KYC Queue (${data?.kycQueue.length ?? 0})`],
                ["DEPOSITS", `Deposits (${data?.deposits.length ?? 0})`],
                ["WITHDRAWALS", `Withdrawals (${data?.withdrawals.length ?? 0})`],
                ["TICKETS", `Tickets (${data?.tickets.length ?? 0})`],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                  tab === k ? "bg-violet-600 text-white" : "glass-card text-slate-300 hover:text-white"
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-amber-300"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Audit
          </button>
        </div>

        {actionMsg && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 font-mono-num text-xs text-amber-200">
            {actionMsg}
          </div>
        )}

        {tab === "RECON" && (
          <div className="glass-card rounded-2xl p-5 overflow-x-auto">
            <h2 className="text-sm font-bold text-white mb-3">
              Real-Time Wallet vs. Append-Only Ledger Proof
            </h2>
            <table className="w-full text-left text-xs font-mono-num">
              <thead className="text-slate-500 border-b border-white/10">
                <tr>
                  <th className="py-2 pr-3">UID</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Wallet</th>
                  <th className="py-2 pr-3 text-right">Stored Total</th>
                  <th className="py-2 pr-3 text-right">Ledger Sum</th>
                  <th className="py-2 text-right">Proof</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(data?.reconciliation.rows || []).map((r, i) => (
                  <tr key={i}>
                    <td className="py-2.5 pr-3 text-white font-bold">{r.uid}</td>
                    <td className="py-2.5 pr-3 font-sans text-slate-300">{r.email}</td>
                    <td className="py-2.5 pr-3 text-violet-300">{r.walletType}</td>
                    <td className="py-2.5 pr-3 text-right text-white">{r.walletTotal.toFixed(4)}</td>
                    <td className="py-2.5 pr-3 text-right text-slate-300">{r.ledgerTotal.toFixed(4)}</td>
                    <td className="py-2.5 text-right">
                      {r.balanced ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Balanced
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-400 font-bold">
                          <XCircle className="h-3.5 w-3.5" /> Diff {r.diffTotal}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "KYC" && (
          <div className="glass-card rounded-2xl p-5 space-y-3">
            {(data?.kycQueue || []).map((k) => (
              <div
                key={String(k.id)}
                className="rounded-xl border border-white/10 bg-[#080812] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-white">
                    UID {String(k.uid)} • {String(k.full_name)} ({String(k.email)})
                  </div>
                  <div className="mt-1 font-mono-num text-slate-400">
                    DL: {String(k.driving_licence_no || "-")} | Passport: {String(k.passport_no || "-")} | Status:{" "}
                    <strong className="text-amber-300">{String(k.advanced_status)}</strong>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void runAction({
                        action: "KYC_REVIEW",
                        userId: Number(k.user_id),
                        decision: "APPROVED",
                      })
                    }
                    className="rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 font-bold text-emerald-300"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction({
                        action: "KYC_REVIEW",
                        userId: Number(k.user_id),
                        decision: "REJECTED",
                      })
                    }
                    className="rounded-lg bg-rose-500/20 border border-rose-500/40 px-3 py-1.5 font-bold text-rose-300"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "DEPOSITS" && (
          <div className="glass-card rounded-2xl p-5 space-y-3">
            {(data?.deposits || []).map((d) => (
              <div
                key={String(d.id)}
                className="rounded-xl border border-white/10 bg-[#080812] p-4 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-num"
              >
                <div>
                  <div className="font-bold text-white">
                    {String(d.order_code)} • +{Number(d.amount).toFixed(2)} USDT
                  </div>
                  <div className="text-slate-400">
                    UID {String(d.uid)} ({String(d.email)}) • Status:{" "}
                    <strong className="text-amber-300">{String(d.status)}</strong>
                  </div>
                </div>
                {d.status === "PENDING" && (
                  <button
                    type="button"
                    onClick={() => void runAction({ action: "CONFIRM_DEPOSIT", depositId: Number(d.id) })}
                    className="rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 font-bold text-emerald-300"
                  >
                    Confirm & Credit Spot
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "WITHDRAWALS" && (
          <div className="glass-card rounded-2xl p-5 space-y-3">
            {(data?.withdrawals || []).map((w) => (
              <div
                key={String(w.id)}
                className="rounded-xl border border-white/10 bg-[#080812] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono-num"
              >
                <div>
                  <div className="font-bold text-white">
                    {String(w.request_code)} • {Number(w.amount).toFixed(2)} USDT (Net {Number(w.net_amount).toFixed(2)})
                  </div>
                  <div className="text-slate-400">
                    UID {String(w.uid)} ({String(w.wallet_type)}) • Status:{" "}
                    <strong className="text-amber-300">{String(w.status)}</strong>
                  </div>
                </div>
                {(w.status === "REQUESTED" || w.status === "VERIFIED") && (
                  <div className="flex gap-2">
                    {w.status === "REQUESTED" && (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction({
                            action: "PROCESS_WITHDRAWAL",
                            withdrawalId: Number(w.id),
                            decision: "VERIFY",
                          })
                        }
                        className="rounded-lg border border-sky-500/40 bg-sky-500/20 px-3 py-1.5 font-bold text-sky-200"
                      >
                        Verify
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void runAction({
                          action: "PROCESS_WITHDRAWAL",
                          withdrawalId: Number(w.id),
                          decision: "PAY",
                        })
                      }
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 font-bold text-emerald-200"
                    >
                      Mark Paid
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction({
                          action: "PROCESS_WITHDRAWAL",
                          withdrawalId: Number(w.id),
                          decision: "REFUND",
                        })
                      }
                      className="rounded-lg border border-violet-500/40 bg-violet-500/20 px-3 py-1.5 font-bold text-violet-200"
                    >
                      Refund 100%
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "TICKETS" && (
          <div className="glass-card rounded-2xl p-5 space-y-3">
            {(data?.tickets || []).map((t) => {
              const id = Number(t.id);
              return (
                <div key={id} className="rounded-xl border border-white/10 bg-[#080812] p-4 space-y-2 text-xs">
                  <div className="flex justify-between font-bold text-white">
                    <span>
                      {String(t.ticket_code)} • {String(t.subject)} (UID {String(t.uid)})
                    </span>
                    <span className="text-amber-300">{String(t.status)}</span>
                  </div>
                  <p className="text-slate-300">{String(t.description)}</p>
                  <div className="flex gap-2">
                    <input
                      value={replyText[id] ?? ""}
                      onChange={(e) => setReplyText((prev) => ({ ...prev, [id]: e.target.value }))}
                      placeholder="Write operations response..."
                      className="flex-1 rounded-lg border border-white/10 bg-[#0d0d1a] px-3 py-1.5 text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void runAction({
                          action: "REPLY_TICKET",
                          ticketId: id,
                          status: "RESOLVED",
                          reply: replyText[id] || "Resolved by RM Wealth Operations.",
                        })
                      }
                      className="btn-primary-rm rounded-lg px-3.5 py-1.5 font-bold"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
