"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Coins,
  Eye,
  EyeOff,
  History,
  PieChart,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";

interface AssetsData {
  totalEquity: number;
  walletTotal: number;
  unrealizedPnl: number;
  dailyRealizedPnl: number;
  wallets: {
    spot: { available: number; locked: number; total: number };
    futures: { available: number; locked: number; total: number };
    perpetual: { available: number; locked: number; total: number };
  };
  recentLedger: Array<{
    id: number;
    wallet_type: string;
    direction: string;
    amount: number;
    entry_type: string;
    reference_id: string;
    memo: string;
    created_at: string;
  }>;
  marketWatch: Array<{
    symbol: string;
    base: string;
    name: string;
    price: number;
    change24h: number;
    accentColor: string;
  }>;
}

export default function AssetsPage() {
  const { hideBalances, setHideBalances, formatMoney, formatPrice, lastUserEventTs, t } = useRM();
  const [data, setData] = useState<AssetsData | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/assets", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.ok) setData(json.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lastUserEventTs]);

  const spotTot = data?.wallets.spot.total ?? 0;
  const futTot = data?.wallets.futures.total ?? 0;
  const perpTot = data?.wallets.perpetual.total ?? 0;
  const grand = Math.max(0.0001, spotTot + futTot + perpTot);

  const spotPct = Math.round((spotTot / grand) * 100);
  const futPct = Math.round((futTot / grand) * 100);
  const perpPct = Math.max(0, 100 - spotPct - futPct);

  // SVG Donut strokes (circumference = 2 * PI * 42 = 263.89)
  const C = 263.89;
  const spotLen = (spotPct / 100) * C;
  const futLen = (futPct / 100) * C;
  const perpLen = (perpPct / 100) * C;

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-6xl mx-auto space-y-5">
        {/* Equity Header Card */}
        <div className="gold-ring-card rounded-3xl p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Wallet className="h-4 w-4" />
                {t("totalBalance")}
                <button
                  type="button"
                  onClick={() => setHideBalances(!hideBalances)}
                  aria-label="Toggle balance visibility"
                  className="rounded-lg border border-white/10 bg-white/[0.05] p-1 text-slate-300 hover:text-white"
                >
                  {hideBalances ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="mt-2 font-mono-num text-3xl sm:text-4xl font-extrabold text-white">
                {formatMoney(data?.totalEquity ?? 0)}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs font-mono-num">
                <span className="text-slate-400">
                  24h Realized PnL:{" "}
                  <strong
                    className={
                      (data?.dailyRealizedPnl ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                    }
                  >
                    {(data?.dailyRealizedPnl ?? 0) >= 0 ? "+" : ""}
                    {formatMoney(data?.dailyRealizedPnl ?? 0)}
                  </strong>
                </span>
                <span className="text-slate-400">
                  Unrealized PnL:{" "}
                  <strong
                    className={(data?.unrealizedPnl ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"}
                  >
                    {(data?.unrealizedPnl ?? 0) >= 0 ? "+" : ""}
                    {formatMoney(data?.unrealizedPnl ?? 0)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/DepositNow"
                className="btn-primary-rm inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                <Coins className="h-3.5 w-3.5" /> Deposit
              </Link>
              <Link
                href="/WithdrawalNow"
                className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-bold text-white hover:bg-white/[0.1]"
              >
                Withdraw
              </Link>
              <Link
                href="/Convert"
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-500/15 px-4 py-2.5 text-xs font-bold text-violet-200 hover:bg-violet-500/25"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" /> Convert
              </Link>
            </div>
          </div>
        </div>

        {/* 3 Sub-Wallet Buckets + Distribution Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                name: "Spot Wallet",
                subtitle: "Deposits & Withdrawals",
                val: data?.wallets.spot,
                color: "border-emerald-500/30",
                badge: "bg-emerald-500/15 text-emerald-300",
                href: "/DepositNow",
              },
              {
                name: "Futures Wallet",
                subtitle: "125x Contracts Margin",
                val: data?.wallets.futures,
                color: "border-violet-500/30",
                badge: "bg-violet-500/15 text-violet-300",
                href: "/Futures",
              },
              {
                name: "Perpetual Wallet",
                subtitle: "100x Perpetual Margin",
                val: data?.wallets.perpetual,
                color: "border-amber-500/30",
                badge: "bg-amber-500/15 text-amber-300",
                href: "/Market_Data",
              },
            ].map((w) => (
              <div key={w.name} className={`glass-card rounded-2xl p-4 border ${w.color} flex flex-col justify-between`}>
                <div>
                  <span className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${w.badge}`}>{w.name}</span>
                  <div className="mt-2.5 font-mono-num text-xl font-extrabold text-white">
                    {formatMoney(w.val?.total ?? 0)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">{w.subtitle}</div>
                </div>
                <div className="mt-4 pt-3 border-t border-white/10 space-y-1 text-[11px] font-mono-num">
                  <div className="flex justify-between text-slate-400">
                    <span>Available</span>
                    <span className="text-slate-200">{formatMoney(w.val?.available ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Locked</span>
                    <span className="text-amber-300">{formatMoney(w.val?.locked ?? 0)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Animated SVG Portfolio Distribution Donut */}
          <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex items-center justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <PieChart className="h-4 w-4 text-violet-400" /> Portfolio Allocation
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="text-slate-300">Spot:</span>
                  <strong className="font-mono-num text-white">{spotPct}%</strong>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
                  <span className="text-slate-300">Futures:</span>
                  <strong className="font-mono-num text-white">{futPct}%</strong>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="text-slate-300">Perpetual:</span>
                  <strong className="font-mono-num text-white">{perpPct}%</strong>
                </div>
              </div>
            </div>

            <svg width="112" height="112" viewBox="0 0 112 112" className="-rotate-90 shrink-0">
              <circle cx="56" cy="56" r="42" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" />
              <circle
                cx="56"
                cy="56"
                r="42"
                fill="none"
                stroke="#10B981"
                strokeWidth="14"
                strokeDasharray={`${spotLen} ${C}`}
                strokeDashoffset="0"
              />
              <circle
                cx="56"
                cy="56"
                r="42"
                fill="none"
                stroke="#8B5CF6"
                strokeWidth="14"
                strokeDasharray={`${futLen} ${C}`}
                strokeDashoffset={-spotLen}
              />
              <circle
                cx="56"
                cy="56"
                r="42"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="14"
                strokeDasharray={`${perpLen} ${C}`}
                strokeDashoffset={-(spotLen + futLen)}
              />
            </svg>
          </div>
        </div>

        {/* Market Watch & Recent Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-white">Tracked Coins (Live Quotes)</h2>
              <Link href="/MarketsReports" className="text-xs text-amber-300 hover:underline inline-flex items-center gap-1">
                All 17 Pairs <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-white/5 text-xs">
              {(data?.marketWatch || []).map((c) => (
                <Link
                  key={c.symbol}
                  href={`/Futures?s=${c.symbol}`}
                  className="flex items-center justify-between py-2.5 hover:bg-white/[0.03] px-2 rounded-lg"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold"
                      style={{ backgroundColor: `${c.accentColor}22`, color: c.accentColor }}
                    >
                      {c.base.slice(0, 3)}
                    </span>
                    <div>
                      <div className="font-bold text-white">{c.base}</div>
                      <div className="text-[10px] text-slate-400">{c.name}</div>
                    </div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="font-bold text-white">${formatPrice(c.price, c.symbol)}</div>
                    <div className={c.change24h >= 0 ? "text-emerald-400" : "text-rose-400"}>
                      {c.change24h >= 0 ? "+" : ""}
                      {c.change24h.toFixed(2)}%
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-white inline-flex items-center gap-2">
                <History className="h-4 w-4 text-violet-400" /> Recent Ledger Entries
              </h2>
              <Link href="/WalletHistory" className="text-xs text-amber-300 hover:underline inline-flex items-center gap-1">
                Full Ledger <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-white/5 text-xs">
              {(data?.recentLedger || []).map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{l.memo}</div>
                    <div className="text-[10px] text-slate-400 font-mono-num">
                      {l.wallet_type} • {l.entry_type} • {l.reference_id}
                    </div>
                  </div>
                  <div
                    className={`font-mono-num font-bold shrink-0 ${
                      l.direction === "CREDIT"
                        ? "text-emerald-400"
                        : l.direction === "DEBIT" || l.direction === "SETTLE_LOCKED_DEBIT"
                          ? "text-rose-400"
                          : "text-amber-300"
                    }`}
                  >
                    {l.direction === "CREDIT" ? "+" : l.direction === "LOCK" ? "LOCK " : l.direction === "UNLOCK" ? "UNLOCK " : "-"}
                    {l.amount.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
