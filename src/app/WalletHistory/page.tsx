"use client";

import { useEffect, useState } from "react";
import { Download, History } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface LedgerRow {
  id: number;
  wallet_type: string;
  direction: string;
  amount: number;
  balance_before: number;
  balance_after: number;
  entry_type: string;
  reference_id: string;
  memo: string;
  created_at: string;
}

export default function WalletHistoryPage() {
  const [items, setItems] = useState<LedgerRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entryType, setEntryType] = useState("ALL");
  const [walletType, setWalletType] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      page: String(page),
      limit: "10",
      type: entryType,
      wallet: walletType,
    });
    if (startDate) qs.set("startDate", startDate);
    if (endDate) qs.set("endDate", endDate);

    fetch(`/api/ledger?${qs.toString()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.ok) {
          setItems(json.data.items || []);
          setTotalPages(json.data.totalPages || 1);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [page, entryType, walletType, startDate, endDate]);

  function exportCsv() {
    const qs = new URLSearchParams({
      type: entryType,
      wallet: walletType,
      format: "csv",
    });
    if (startDate) qs.set("startDate", startDate);
    if (endDate) qs.set("endDate", endDate);
    const a = document.createElement("a");
    a.href = `/api/ledger?${qs.toString()}`;
    a.download = "rm-wealth-ledger.csv";
    a.click();
  }

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-6xl mx-auto space-y-4">
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase text-violet-300">
                <History className="h-4 w-4" /> Immutable Double-Entry Audit Log
              </div>
              <h1 className="text-xl font-extrabold text-white mt-0.5">Wallet Transaction Ledger</h1>
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <select
              value={entryType}
              onChange={(e) => {
                setPage(1);
                setEntryType(e.target.value);
              }}
              className="rounded-xl border border-white/10 bg-[#090913] px-3 py-2 text-white outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="DEPOSIT">Deposit</option>
              <option value="WITHDRAWAL">Withdrawal</option>
              <option value="CONVERT">Convert</option>
              <option value="TRADE_PNL">Trade PnL</option>
              <option value="MARGIN_LOCK">Margin Lock</option>
              <option value="MARGIN_RELEASE">Margin Release</option>
              <option value="FEE">Fee</option>
              <option value="REFERRAL_REBATE">Referral Rebate</option>
              <option value="REFUND">Refund</option>
              <option value="PAPER_BONUS">Paper Bonus</option>
            </select>

            <select
              value={walletType}
              onChange={(e) => {
                setPage(1);
                setWalletType(e.target.value);
              }}
              className="rounded-xl border border-white/10 bg-[#090913] px-3 py-2 text-white outline-none"
            >
              <option value="ALL">All Wallets</option>
              <option value="SPOT">SPOT</option>
              <option value="FUTURES">FUTURES</option>
              <option value="PERPETUAL">PERPETUAL</option>
            </select>

            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPage(1);
                setStartDate(e.target.value);
              }}
              className="rounded-xl border border-white/10 bg-[#090913] px-3 py-2 text-white outline-none"
            />

            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPage(1);
                setEndDate(e.target.value);
              }}
              className="rounded-xl border border-white/10 bg-[#090913] px-3 py-2 text-white outline-none"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-num">
              <thead className="text-slate-500 border-b border-white/5">
                <tr>
                  <th className="py-2.5 pr-3">ID</th>
                  <th className="py-2.5 pr-3">Wallet</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Amount</th>
                  <th className="py-2.5 pr-3 hidden md:table-cell">Before → After</th>
                  <th className="py-2.5 pr-3">Details</th>
                  <th className="py-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 text-slate-500">#{r.id}</td>
                    <td className="py-2.5 pr-3 text-violet-300 font-bold">{r.wallet_type}</td>
                    <td className="py-2.5 pr-3 text-slate-300">{r.entry_type}</td>
                    <td
                      className={`py-2.5 pr-3 font-bold ${
                        r.direction === "CREDIT"
                          ? "text-emerald-400"
                          : r.direction === "LOCK" || r.direction === "UNLOCK"
                            ? "text-amber-300"
                            : "text-rose-400"
                      }`}
                    >
                      {r.direction} {r.amount.toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-400 hidden md:table-cell">
                      {r.balance_before.toFixed(2)} → {r.balance_after.toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 font-sans text-slate-200 max-w-xs truncate">{r.memo}</td>
                    <td className="py-2.5 text-slate-500">{r.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-white/10 px-3 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-white/10 px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
