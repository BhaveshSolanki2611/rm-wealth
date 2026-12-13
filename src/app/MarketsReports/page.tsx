"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart2, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PriceFlash } from "@/components/PriceFlash";
import { useRM } from "@/context/RMContext";

export default function MarketsReportsPage() {
  const router = useRouter();
  const { tickers, formatPrice } = useRM();
  const [tab, setTab] = useState<"ALL" | "FUTURES" | "PERPETUAL">("FUTURES");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<"volume" | "change" | "price">("volume");

  const filtered = useMemo(() => {
    let list = [...tickers];
    if (tab === "FUTURES") list = list.filter((t) => t.isFutures);
    if (tab === "PERPETUAL") list = list.filter((t) => t.isPerpetual);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.symbol.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.base.toLowerCase().includes(q)
      );
    }
    if (sortKey === "change") {
      list.sort((a, b) => b.priceChangePercent24h - a.priceChangePercent24h);
    } else if (sortKey === "price") {
      list.sort((a, b) => b.lastPrice - a.lastPrice);
    } else {
      list.sort((a, b) => b.quoteVolume24h - a.quoteVolume24h);
    }
    return list;
  }, [tickers, tab, search, sortKey]);

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-6xl mx-auto space-y-4">
        <div className="glass-card rounded-2xl p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                <BarChart2 className="h-4 w-4" /> Live Synchronized Market Directory
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                Futures & Perpetual Markets
              </h1>
            </div>

            <div className="relative">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search symbol or coin..."
                className="w-full sm:w-64 rounded-xl border border-white/10 bg-[#090913] pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-1.5">
              {(
                [
                  ["FUTURES", "Futures (13)"],
                  ["PERPETUAL", "Perpetual (15)"],
                  ["ALL", "All Listed (17)"],
                ] as const
              ).map(([key, lbl]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    tab === key
                      ? "bg-violet-600 text-white"
                      : "bg-white/[0.04] text-slate-400 hover:text-white"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Sort:</span>
              {(["volume", "change", "price"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSortKey(k)}
                  className={`rounded-lg px-2.5 py-1 font-semibold capitalize ${
                    sortKey === k
                      ? "bg-amber-500/20 text-amber-300 border border-amber-400/40"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] uppercase text-slate-500 border-b border-white/5">
                <tr>
                  <th className="py-2.5 pr-3">Contract</th>
                  <th className="py-2.5 pr-3 text-right">Last Price</th>
                  <th className="py-2.5 pr-3 text-right hidden sm:table-cell">Mark Price</th>
                  <th className="py-2.5 pr-3 text-right">24h Change</th>
                  <th className="py-2.5 pr-3 text-right hidden md:table-cell">Funding Rate</th>
                  <th className="py-2.5 text-right">24h Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((item) => {
                  const pos = item.priceChangePercent24h >= 0;
                  const targetRoute =
                    tab === "PERPETUAL" ? `/Market_Data?s=${item.symbol}` : `/Futures?s=${item.symbol}`;
                  return (
                    <tr
                      key={item.symbol}
                      onClick={() => router.push(targetRoute)}
                      className="cursor-pointer hover:bg-violet-500/10 transition-colors"
                    >
                      <td className="py-3 pr-3">
                        <div className="font-bold text-white">{item.symbol}</div>
                        <div className="text-[10px] text-slate-400">
                          {item.name} • Up to {item.maxLeverage}x
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-num font-bold text-white">
                        <PriceFlash price={item.lastPrice} formatted={`$${formatPrice(item.lastPrice, item.symbol)}`} />
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-num text-amber-300 hidden sm:table-cell">
                        ${formatPrice(item.markPrice, item.symbol)}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-num">
                        <span
                          className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                            pos ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {pos ? "+" : ""}
                          {item.priceChangePercent24h.toFixed(2)}%
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-num text-violet-300 hidden md:table-cell">
                        {(item.fundingRate * 100).toFixed(4)}%
                      </td>
                      <td className="py-3 text-right font-mono-num text-slate-300">
                        ${(item.quoteVolume24h / 1_000_000).toFixed(2)}M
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
