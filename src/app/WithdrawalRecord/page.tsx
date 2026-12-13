"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface WithdrawalItem {
  id: number;
  request_code: string;
  wallet_type: string;
  destination_address: string;
  amount: number;
  fee: number;
  net_amount: number;
  status: string;
  batch_id: string | null;
  payout_id: string | null;
  created_at: string;
  verified_at: string | null;
  settled_at: string | null;
}

export default function WithdrawalRecordPage() {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [requests, setRequests] = useState<WithdrawalItem[]>([]);
  const [summary, setSummary] = useState({
    totalRequested: 0,
    totalFees: 0,
    totalNetPaid: 0,
    totalRefunded: 0,
    totalPendingLocked: 0,
  });

  useEffect(() => {
    let active = true;
    fetch(`/api/withdrawals?status=${statusFilter}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.ok) {
          setRequests(json.data.requests || []);
          setSummary(json.data.summary);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [statusFilter]);

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-6xl mx-auto space-y-5">
        {/* Exact Reconciling Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            ["Total Requested", summary.totalRequested, "text-white"],
            ["Net Paid", summary.totalNetPaid, "text-emerald-400"],
            ["Flat Fees Paid", summary.totalFees, "text-amber-300"],
            ["Refunded", summary.totalRefunded, "text-violet-300"],
            ["Pending Locked", summary.totalPendingLocked, "text-sky-300"],
          ].map(([label, val, color]) => (
            <div key={String(label)} className="glass-card rounded-2xl p-3.5">
              <div className="text-[11px] text-slate-400">{label}</div>
              <div className={`mt-1 font-mono-num text-lg font-extrabold ${color}`}>
                {Number(val).toFixed(2)} <span className="text-[10px]">USDT</span>
              </div>
            </div>
          ))}
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase text-amber-300">
                <History className="h-4 w-4" /> Payout Pipeline Audit
              </div>
              <h1 className="text-xl font-extrabold text-white mt-0.5">Withdrawal Records</h1>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-white/15 bg-[#090913] px-3 py-1.5 text-xs text-white outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="REQUESTED">Requested</option>
                <option value="VERIFIED">Verified</option>
                <option value="PAID">Paid</option>
                <option value="REFUNDED">Refunded</option>
              </select>
              <Link
                href="/WithdrawalNow"
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.05]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> New Request
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left text-xs font-mono-num">
              <thead className="text-slate-500 border-b border-white/5">
                <tr>
                  <th className="py-2.5 pr-3">Code</th>
                  <th className="py-2.5 pr-3">Wallet</th>
                  <th className="py-2.5 pr-3">Requested</th>
                  <th className="py-2.5 pr-3">Fee</th>
                  <th className="py-2.5 pr-3">Net</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">Batch / Payout ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-3 font-bold text-white">{r.request_code}</td>
                    <td className="py-3 pr-3 text-slate-300">{r.wallet_type}</td>
                    <td className="py-3 pr-3 text-white">{r.amount.toFixed(2)}</td>
                    <td className="py-3 pr-3 text-amber-300">{r.fee.toFixed(2)}</td>
                    <td className="py-3 pr-3 text-emerald-400 font-bold">{r.net_amount.toFixed(2)}</td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          r.status === "PAID"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : r.status === "REFUNDED"
                              ? "bg-violet-500/20 text-violet-300"
                              : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 text-slate-400">
                      {r.batch_id ? `${r.batch_id} / ${r.payout_id}` : "Pending review"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
