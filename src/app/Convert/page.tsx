"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownUp, ArrowLeftRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";

interface WalletRow {
  account_type: string;
  available: number;
}

interface ConvertRow {
  id: number;
  wallet_type: string;
  direction: string;
  amount: number;
  reference_id: string;
  memo: string;
  created_at: string;
}

export default function ConvertPage() {
  const { lastUserEventTs } = useRM();
  const [fromWallet, setFromWallet] = useState<"SPOT" | "FUTURES" | "PERPETUAL">("SPOT");
  const [toWallet, setToWallet] = useState<"SPOT" | "FUTURES" | "PERPETUAL">("FUTURES");
  const [amount, setAmount] = useState("");
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [history, setHistory] = useState<ConvertRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/convert", { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    if (json.ok) {
      setWallets(json.data.wallets || []);
      setHistory(json.data.history || []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/convert", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.ok) {
          setWallets(json.data.wallets || []);
          setHistory(json.data.history || []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lastUserEventTs]);

  const fromAvail = Number(wallets.find((w) => w.account_type === fromWallet)?.available || 0);

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromWallet, toWallet, amount: Number(amount) }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setMsg({ ok: false, text: json.error || "Transfer failed." });
      } else {
        setMsg({ ok: true, text: `Transferred ${amount} USDT (${fromWallet} -> ${toWallet}) instantly!` });
        setAmount("");
        await loadData();
      }
    } catch {
      setMsg({ ok: false, text: "Network error transferring funds." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-3xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-5 sm:p-7 space-y-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-300">
              <ArrowLeftRight className="h-4 w-4" /> Zero-Fee Internal Ledger Move
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1">Convert Sub-Wallets</h1>
          </div>

          <form onSubmit={handleTransfer} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-end">
              <div className="sm:col-span-5">
                <label className="text-xs font-semibold text-slate-300">From Wallet</label>
                <select
                  value={fromWallet}
                  onChange={(e) => setFromWallet(e.target.value as "SPOT" | "FUTURES" | "PERPETUAL")}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2.5 text-sm font-bold text-white outline-none"
                >
                  <option value="SPOT">SPOT</option>
                  <option value="FUTURES">FUTURES</option>
                  <option value="PERPETUAL">PERPETUAL</option>
                </select>
              </div>

              <div className="sm:col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    const tmp = fromWallet;
                    setFromWallet(toWallet);
                    setToWallet(tmp);
                  }}
                  className="rounded-xl border border-violet-500/30 bg-violet-500/15 p-2.5 text-amber-300 hover:bg-violet-500/25"
                >
                  <ArrowDownUp className="h-4 w-4" />
                </button>
              </div>

              <div className="sm:col-span-5">
                <label className="text-xs font-semibold text-slate-300">To Wallet</label>
                <select
                  value={toWallet}
                  onChange={(e) => setToWallet(e.target.value as "SPOT" | "FUTURES" | "PERPETUAL")}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2.5 text-sm font-bold text-white outline-none"
                >
                  <option value="FUTURES">FUTURES</option>
                  <option value="PERPETUAL">PERPETUAL</option>
                  <option value="SPOT">SPOT</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label className="font-semibold text-slate-300">Amount (USDT)</label>
                <button
                  type="button"
                  onClick={() => setAmount(String(fromAvail))}
                  className="font-mono-num font-bold text-amber-300 hover:underline"
                >
                  Max {fromAvail.toFixed(4)}
                </button>
              </div>
              <input
                type="number"
                step="any"
                min={0.01}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 font-mono-num text-sm text-white outline-none focus:border-violet-500"
              />
            </div>

            <div className="rounded-xl bg-[#080812] border border-white/10 p-3 text-xs font-mono-num flex justify-between">
              <span className="text-slate-400">Transfer Fee: <strong className="text-emerald-400">0.00 USDT</strong></span>
              <span className="text-slate-400">Receive: <strong className="text-white">{(Number(amount) || 0).toFixed(2)} USDT</strong></span>
            </div>

            {msg && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs ${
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
              className="btn-primary-rm w-full rounded-xl py-3 text-sm font-bold disabled:opacity-50"
            >
              {submitting ? "Transferring..." : "Confirm Instant Transfer"}
            </button>
          </form>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h2 className="text-sm font-bold text-white mb-3">Convert Balance History</h2>
          <div className="divide-y divide-white/5 text-xs font-mono-num">
            {history.map((h) => (
              <div key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-slate-200 font-sans font-semibold">{h.memo}</div>
                  <div className="text-[10px] text-slate-500">
                    {h.reference_id} • {h.created_at}
                  </div>
                </div>
                <span className={h.direction === "CREDIT" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                  {h.direction === "CREDIT" ? "+" : "-"}
                  {h.amount.toFixed(2)} ({h.wallet_type})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
