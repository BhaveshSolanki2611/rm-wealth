"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Calculator,
  Coins,
  Flame,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CompoundingCalculator } from "@/components/CompoundingCalculator";
import { PriceFlash } from "@/components/PriceFlash";
import { SparklineSvg } from "@/components/SparklineSvg";
import { useRM } from "@/context/RMContext";

gsap.registerPlugin(useGSAP);

const FEATURED_SYMBOLS = ["BTCUSDT", "ETHUSDT", "TRXUSDT", "DOGEUSDT"];

export default function HomePage() {
  const router = useRouter();
  const scopeRef = useRef<HTMLDivElement | null>(null);
  const { tickers, tickerMap, formatPrice, t } = useRM();
  const [sortBy, setSortBy] = useState<"turnover" | "gainers" | "losers">("turnover");
  const [search, setSearch] = useState("");
  const [showSimulator, setShowSimulator] = useState(false);

  useGSAP(
    () => {
      gsap.from(".home-reveal", {
        y: 18,
        opacity: 0,
        stagger: 0.06,
        duration: 0.5,
        ease: "power2.out",
      });
    },
    { scope: scopeRef }
  );

  const featuredCards = FEATURED_SYMBOLS.map((sym) => tickerMap.get(sym)).filter(Boolean);

  const sortedList = useMemo(() => {
    let list = [...tickers];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (x) =>
          x.symbol.toLowerCase().includes(q) ||
          x.name.toLowerCase().includes(q) ||
          x.base.toLowerCase().includes(q)
      );
    }
    if (sortBy === "gainers") {
      list.sort((a, b) => b.priceChangePercent24h - a.priceChangePercent24h);
    } else if (sortBy === "losers") {
      list.sort((a, b) => a.priceChangePercent24h - b.priceChangePercent24h);
    } else {
      list.sort((a, b) => b.quoteVolume24h - a.quoteVolume24h);
    }
    return list;
  }, [tickers, sortBy, search]);

  return (
    <AppShell>
      <div ref={scopeRef} className="p-3 sm:p-6 max-w-6xl mx-auto space-y-5">
        {/* Announcement Ticker */}
        <div className="home-reveal flex items-center justify-between gap-3 rounded-2xl border border-violet-500/25 bg-gradient-to-r from-violet-950/60 via-[#101022] to-amber-950/30 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="truncate text-slate-200">
              <strong>RM Wealth Live Engine:</strong> All 17 Futures & Perpetual markets run on a single synchronized
              Binance stream with 0% internal Convert fees and flat 1.00 USDT withdrawal fees.
            </span>
          </div>
          <Link href="/SupportCenter" className="shrink-0 text-amber-300 font-semibold hover:underline">
            FAQ
          </Link>
        </div>

        {/* Featured 4 Coin Mini-Cards (BTC / ETH / TRX / DOGE) */}
        <div className="home-reveal grid grid-cols-2 lg:grid-cols-4 gap-3">
          {featuredCards.map((item) => {
            if (!item) return null;
            const pos = item.priceChangePercent24h >= 0;
            return (
                <Link
                  key={item.symbol}
                  href={`/Futures?s=${item.symbol}`}
                  className="glass-card rounded-2xl p-3 sm:p-3.5 min-w-0 overflow-hidden hover:border-violet-400/50 transition-all group"
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white group-hover:text-amber-300 transition-colors truncate">
                        {item.base}/USDT
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{item.name}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-1.5 sm:px-2 py-0.5 font-mono-num text-[10px] sm:text-[11px] font-bold ${
                        pos ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {pos ? "+" : ""}
                      {item.priceChangePercent24h.toFixed(2)}%
                    </span>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-1.5 min-w-0">
                    <PriceFlash
                      price={item.lastPrice}
                      formatted={`$${formatPrice(item.lastPrice, item.symbol)}`}
                      className="text-sm sm:text-lg font-extrabold text-white truncate min-w-0"
                    />
                    <SparklineSvg
                      data={item.sparkline}
                      positive={pos}
                      width={72}
                      height={26}
                      className="w-11 sm:w-[72px] h-5 sm:h-[26px] shrink-0"
                    />
                  </div>
                </Link>
            );
          })}
        </div>

        {/* Quick Actions Bar */}
        <div className="home-reveal grid grid-cols-4 sm:grid-cols-5 gap-2.5">
          {[
            { href: "/DepositNow", label: t("deposit"), icon: Coins, accent: "text-emerald-300" },
            { href: "/WithdrawalNow", label: t("withdraw"), icon: Wallet, accent: "text-amber-300" },
            { href: "/Convert", label: t("convert"), icon: ArrowLeftRight, accent: "text-violet-300" },
            { href: "/Futures", label: "Quick Trade", icon: Sparkles, accent: "text-fuchsia-300" },
          ].map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.href}
                href={act.href}
                className="glass-card rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:border-violet-400/40 transition-all"
              >
                <div className="rounded-xl bg-white/[0.04] p-2">
                  <Icon className={`h-4 w-4 ${act.accent}`} />
                </div>
                <span className="text-[11px] font-semibold text-slate-200">{act.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setShowSimulator((s) => !s)}
            className="hidden sm:flex glass-card rounded-2xl p-3 flex-col items-center justify-center gap-1.5 text-center hover:border-amber-400/40 transition-all"
          >
            <div className="rounded-xl bg-amber-500/15 p-2">
              <Calculator className="h-4 w-4 text-amber-300" />
            </div>
            <span className="text-[11px] font-semibold text-amber-200">Compounding</span>
          </button>
        </div>

        {showSimulator && (
          <div className="home-reveal">
            <CompoundingCalculator compact />
          </div>
        )}

        {/* Quick Buy / Trade Banner */}
        <div className="home-reveal gold-ring-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Synchronized Derivatives Execution
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-white mt-0.5">
              Trade 17 Perpetual & Futures Contracts Live
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Move USDT between Spot and Futures instantaneously at 0% fee via Convert.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/Futures?s=BTCUSDT"
              className="btn-primary-rm inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
            >
              BTCUSDT 125x <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/Market_Data?s=ETHUSDT"
              className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-bold text-white hover:bg-white/[0.1]"
            >
              ETH Perpetual
            </Link>
          </div>
        </div>

        {/* 17-Pair Sortable Market List */}
        <div className="home-reveal glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              {(
                [
                  ["turnover", "24h Turnover", Flame],
                  ["gainers", "Top Change", TrendingUp],
                  ["losers", "Top Losers", TrendingDown],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSortBy(key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    sortBy === key
                      ? "bg-violet-600/30 border border-violet-500/40 text-amber-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("searchPairs")}
                className="w-full sm:w-56 rounded-xl border border-white/10 bg-[#090913] pl-8 pr-3 py-1.5 text-xs text-white outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] uppercase text-slate-500 border-b border-white/5">
                <tr>
                  <th className="py-2.5 pr-3">Pair</th>
                  <th className="py-2.5 pr-3 hidden sm:table-cell">7d Trend</th>
                  <th className="py-2.5 pr-3 text-right">Last Price</th>
                  <th className="py-2.5 pr-3 text-right">24h Change</th>
                  <th className="py-2.5 text-right hidden md:table-cell">24h Turnover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sortedList.map((row) => {
                  const pos = row.priceChangePercent24h >= 0;
                  return (
                    <tr
                      key={row.symbol}
                      onClick={() => router.push(`/Futures?s=${row.symbol}`)}
                      className="cursor-pointer hover:bg-violet-500/10 transition-colors"
                    >
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-extrabold text-white border border-white/10"
                            style={{ backgroundColor: `${row.accentColor}22`, color: row.accentColor }}
                          >
                            {row.base.slice(0, 3)}
                          </span>
                          <div>
                            <div className="font-bold text-white">
                              {row.base}
                              <span className="text-slate-500 font-normal">/USDT</span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {row.name} • {row.maxLeverage}x
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3 hidden sm:table-cell">
                        <SparklineSvg data={row.sparkline} positive={pos} width={76} height={24} />
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-num font-bold text-white">
                        <PriceFlash price={row.lastPrice} formatted={`$${formatPrice(row.lastPrice, row.symbol)}`} />
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-num">
                        <span
                          className={`inline-block rounded-lg px-2 py-1 text-[11px] font-bold ${
                            pos ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {pos ? "+" : ""}
                          {row.priceChangePercent24h.toFixed(2)}%
                        </span>
                      </td>
                      <td className="py-3 text-right font-mono-num text-slate-300 hidden md:table-cell">
                        ${(row.quoteVolume24h / 1_000_000).toFixed(2)}M
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
