"use client";

import Link from "next/link";
import { Cpu, Database, Info, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";

export default function AboutPage() {
  return (
    <AppShell requireAuth={false}>
      <div className="p-3 sm:p-6 max-w-4xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase text-amber-300">
            <Info className="h-4 w-4" /> About RM Wealth
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Transparent, Ledger-First Crypto Derivatives Platform
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            RM Wealth was architected to demonstrate how a high-concurrency crypto derivatives terminal should operate:
            single-source live market pricing from Binance Futures streams, append-only double-entry accounting across
            Spot/Futures/Perpetual wallets, transparent fee rules, and honest user protections.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {[
              {
                icon: Database,
                title: "Immutable Double-Entry",
                desc: "Every wallet balance equals the algebraic sum of its ledger rows, verifiable in 1 click on the Admin Auditor.",
              },
              {
                icon: Cpu,
                title: "O(1) Upstream Multiplexing",
                desc: "A single shared exchange WebSocket feeds thousands of connected user sockets without duplicating API rate limits.",
              },
              {
                icon: ShieldCheck,
                title: "Honest Claims Only",
                desc: "No fabricated reserve numbers, no hidden withdrawal traps, and explicit separation of paper simulation from live custody.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="rounded-2xl border border-white/10 bg-[#080812] p-4">
                  <Icon className="h-5 w-5 text-violet-400 mb-2" />
                  <h2 className="text-sm font-bold text-white">{card.title}</h2>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-wrap gap-3 text-xs">
            <Link href="/SupportCenter" className="text-amber-300 hover:underline font-semibold">
              Read 20-Item FAQ
            </Link>
            <Link href="/risk" className="text-violet-300 hover:underline font-semibold">
              Derivatives Risk Disclosure
            </Link>
            <Link href="/terms" className="text-slate-300 hover:underline font-semibold">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
