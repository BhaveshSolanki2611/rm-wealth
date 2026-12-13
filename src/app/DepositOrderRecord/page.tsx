"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface DepositOrder {
  id: number;
  order_code: string;
  payment_id: string;
  network: string;
  deposit_address: string;
  tx_hash: string | null;
  amount: number;
  status: string;
  created_at: string;
}

export default function DepositOrderRecordPage() {
  const [orders, setOrders] = useState<DepositOrder[]>([]);

  useEffect(() => {
    fetch("/api/deposits", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setOrders(j.data.orders || []);
      })
      .catch(() => {});
  }, []);

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-5xl mx-auto space-y-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase text-amber-300">
                <FileText className="h-4 w-4" /> Cashier Audit Trail
              </div>
              <h1 className="text-xl font-extrabold text-white mt-0.5">Deposit Order History</h1>
            </div>
            <Link
              href="/DepositNow"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.05]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> New Deposit
            </Link>
          </div>

          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left text-xs font-mono-num">
              <thead className="text-slate-500 border-b border-white/5">
                <tr>
                  <th className="py-2.5 pr-3">Order Code</th>
                  <th className="py-2.5 pr-3">Payment ID</th>
                  <th className="py-2.5 pr-3">Amount</th>
                  <th className="py-2.5 pr-3 hidden md:table-cell">BEP20 Address</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-3 font-bold text-white">{o.order_code}</td>
                    <td className="py-3 pr-3 text-violet-300">{o.payment_id}</td>
                    <td className="py-3 pr-3 font-bold text-emerald-400">+{o.amount.toFixed(2)} USDT</td>
                    <td className="py-3 pr-3 text-slate-400 hidden md:table-cell">
                      {o.deposit_address.slice(0, 10)}...{o.deposit_address.slice(-6)}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          o.status === "COMPLETED"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3 text-slate-400">{o.created_at}</td>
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
