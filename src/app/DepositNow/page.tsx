"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Check, Coins, Copy, History, Info } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";

export default function DepositNowPage() {
  const { formatMoney, lastUserEventTs } = useRM();
  const [depositAddress, setDepositAddress] = useState("");
  const [spotAvailable, setSpotAvailable] = useState(0);
  const [amount, setAmount] = useState("500");
  const [mode, setMode] = useState<"INSTANT_PAPER" | "PENDING_REVIEW">("INSTANT_PAPER");
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/deposits", { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    if (json.ok) {
      setDepositAddress(json.data.depositAddress);
      setSpotAvailable(json.data.spotAvailable);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/deposits", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.ok) {
          setDepositAddress(json.data.depositAddress);
          setSpotAvailable(json.data.spotAvailable);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lastUserEventTs]);

  async function submitDeposit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/deposits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(amount), mode }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setResult({ ok: false, text: json.error || "Deposit failed." });
      } else {
        setResult({
          ok: true,
          text:
            mode === "INSTANT_PAPER"
              ? `Order ${json.data.order.order_code} confirmed! +${json.data.order.amount} USDT credited to Spot.`
              : `Order ${json.data.order.order_code} queued for Admin confirmation.`,
        });
        await loadData();
      }
    } catch {
      setResult({ ok: false, text: "Network error creating deposit." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-3xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-5 sm:p-7 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <Coins className="h-4 w-4" /> Paper Cashier • Spot Credit
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1">Deposit USDT (BEP20)</h1>
            </div>
            <Link
              href="/DepositOrderRecord"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 hover:text-amber-300"
            >
              <History className="h-3.5 w-3.5" /> Deposit Records
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center rounded-2xl border border-violet-500/20 bg-[#080812] p-4">
            <div className="md:col-span-4 flex justify-center">
              <div className="rounded-2xl bg-white p-3">
                <QRCodeSVG value={depositAddress || "0x0"} size={132} />
              </div>
            </div>
            <div className="md:col-span-8 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Network</span>
                <span className="rounded-lg bg-amber-500/15 border border-amber-400/30 px-2.5 py-0.5 font-bold text-amber-300">
                  BNB Smart Chain (BEP20)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Spot Available</span>
                <span className="font-mono-num font-bold text-white">{formatMoney(spotAvailable)}</span>
              </div>
              <div>
                <div className="text-slate-400 mb-1">Assigned Paper BEP20 Address</div>
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0d0d1a] px-3 py-2">
                  <span className="font-mono-num text-[11px] text-slate-200 truncate flex-1">
                    {depositAddress || "Generating..."}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(depositAddress);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="text-amber-300 hover:text-white shrink-0"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={submitDeposit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-300">Amount (USDT)</label>
                <input
                  type="number"
                  min={10}
                  step="any"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 font-mono-num text-sm text-white outline-none focus:border-violet-500"
                />
                <div className="flex gap-1.5 mt-2">
                  {[100, 500, 1000, 5000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAmount(String(v))}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-mono-num text-slate-300 hover:border-amber-400/50"
                    >
                      ${v}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300">Simulation Settlement Mode</label>
                <div className="mt-1.5 grid grid-cols-1 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setMode("INSTANT_PAPER")}
                    className={`rounded-xl border px-3 py-2 text-left font-semibold ${
                      mode === "INSTANT_PAPER"
                        ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                        : "border-white/10 text-slate-400"
                    }`}
                  >
                    Instant Paper Credit (Immediate Spot balance)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("PENDING_REVIEW")}
                    className={`rounded-xl border px-3 py-2 text-left font-semibold ${
                      mode === "PENDING_REVIEW"
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                        : "border-white/10 text-slate-400"
                    }`}
                  >
                    Pending Order (Test Admin Queue Approval)
                  </button>
                </div>
              </div>
            </div>

            {result && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs ${
                  result.ok
                    ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                    : "border border-rose-500/35 bg-rose-500/15 text-rose-200"
                }`}
              >
                {result.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary-rm w-full rounded-xl py-3 text-sm font-bold disabled:opacity-50"
            >
              {submitting ? "Creating Payment Order..." : "Create Deposit Order (0% Fee)"}
            </button>
          </form>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 space-y-1 text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Info className="h-3.5 w-3.5 text-violet-400" /> Transparent Cashier Policy
            </div>
            <p>• Deposit fee is strictly 0%. Every completed order records a unique `DEP_` ID and Payment ID.</p>
            <p>• Deposits land in your Spot wallet. Use Convert (0% fee) to transfer funds to Futures or Perpetual.</p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
