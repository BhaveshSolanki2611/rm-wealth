"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, History, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";
import { FEE_SCHEDULE } from "@/lib/constants";

interface WalletRow {
  account_type: string;
  available: number;
  locked: number;
}

export default function WithdrawalNowPage() {
  const { user, lastUserEventTs } = useRM();
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [walletType, setWalletType] = useState<"SPOT" | "FUTURES" | "PERPETUAL">("SPOT");
  const [address, setAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadInfo = useCallback(async () => {
    const res = await fetch("/api/withdrawals", { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    if (json.ok) {
      setWallets(json.data.wallets || []);
      if (json.data.defaultAddress && !address) {
        setAddress(json.data.defaultAddress);
      }
    }
  }, [address]);

  useEffect(() => {
    let active = true;
    fetch("/api/withdrawals", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.ok) return;
        setWallets(json.data.wallets || []);
        if (json.data.defaultAddress) {
          setAddress((prev) => prev || json.data.defaultAddress);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lastUserEventTs]);

  const activeWallet = wallets.find((w) => w.account_type === walletType);
  const avail = Number(activeWallet?.available || 0);
  const numAmt = Number(amount) || 0;
  const flatFee = FEE_SCHEDULE.withdrawalFlatFeeUsdt;
  const netReceive = Math.max(0, numAmt - flatFee);

  async function submitWithdraw(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletType,
          amount: numAmt,
          destinationAddress: address,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({ ok: false, text: json.error || "Withdrawal failed." });
      } else {
        setFeedback({
          ok: true,
          text: `Withdrawal ${json.data.request.request_code} submitted (${json.data.request.net_amount} USDT net). Your account remains unlocked.`,
        });
        setAmount("");
        await loadInfo();
      }
    } catch {
      setFeedback({ ok: false, text: "Network error submitting withdrawal." });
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
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                <ArrowLeftRight className="h-4 w-4" /> Transparent Cashier • Flat 1.00 USDT Fee
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1">Withdraw USDT (BEP20)</h1>
            </div>
            <Link
              href="/WithdrawalRecord"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 hover:text-amber-300"
            >
              <History className="h-3.5 w-3.5" /> History
            </Link>
          </div>

          <form onSubmit={submitWithdraw} className="space-y-4">
            {/* Source Wallet Picker */}
            <div>
              <label className="text-xs font-semibold text-slate-300">Source Wallet</label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(["SPOT", "FUTURES", "PERPETUAL"] as const).map((wt) => {
                  const w = wallets.find((x) => x.account_type === wt);
                  return (
                    <button
                      key={wt}
                      type="button"
                      onClick={() => setWalletType(wt)}
                      className={`rounded-xl border p-2.5 text-left transition-all ${
                        walletType === wt
                          ? "border-violet-500 bg-violet-600/20 text-white"
                          : "border-white/10 bg-[#090913] text-slate-400"
                      }`}
                    >
                      <div className="text-[11px] font-bold">{wt}</div>
                      <div className="font-mono-num text-xs font-extrabold text-amber-300 mt-0.5">
                        {Number(w?.available || 0).toFixed(2)} USDT
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label className="font-semibold text-slate-300">Destination BEP20 Wallet (0x...)</label>
                {!user?.bep20Address && (
                  <Link href="/BasicVerification" className="text-amber-300 hover:underline">
                    Save default in Basic KYC
                  </Link>
                )}
              </div>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="0x..."
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 font-mono-num text-xs text-white outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label className="font-semibold text-slate-300">Withdrawal Amount (Min 10 USDT)</label>
                <button
                  type="button"
                  onClick={() => setAmount(String(avail))}
                  className="font-bold text-amber-300 hover:underline"
                >
                  Get Max ({avail.toFixed(2)})
                </button>
              </div>
              <input
                type="number"
                step="any"
                min={10}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 font-mono-num text-sm text-white outline-none focus:border-violet-500"
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-[#080812] p-3.5 space-y-1.5 text-xs font-mono-num">
              <div className="flex justify-between text-slate-400">
                <span>Network</span>
                <span className="text-white">BNB Smart Chain (BEP20)</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Handling Fee (Flat)</span>
                <span className="text-amber-300">{flatFee.toFixed(2)} USDT</span>
              </div>
              <div className="flex justify-between text-slate-200 font-bold pt-1 border-t border-white/10">
                <span>Net Payout You Receive</span>
                <span className="text-emerald-400">{netReceive.toFixed(2)} USDT</span>
              </div>
            </div>

            {feedback && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs ${
                  feedback.ok
                    ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                    : "border border-rose-500/35 bg-rose-500/15 text-rose-200"
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary-rm w-full rounded-xl py-3 text-sm font-bold disabled:opacity-50"
            >
              {submitting ? "Submitting Request..." : "Confirm Withdrawal"}
            </button>
          </form>

          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-[11px] text-slate-300 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong>Fair Exit Guarantee:</strong> Only the requested USDT amount is temporarily locked during payout
              verification. Your account is never frozen, and rejected/refunded requests return 100% back to your wallet.
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
