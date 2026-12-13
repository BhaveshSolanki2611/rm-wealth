"use client";

import { useState } from "react";
import { ChevronDown, HelpCircle, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FAQ_ITEMS } from "@/lib/constants";

export default function SupportCenterPage() {
  const [search, setSearch] = useState("");
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const filtered = FAQ_ITEMS.filter(
    (item) =>
      item.q.toLowerCase().includes(search.toLowerCase()) ||
      item.a.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell requireAuth={false}>
      <div className="p-3 sm:p-6 max-w-4xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase text-amber-300">
                <HelpCircle className="h-4 w-4" /> Help Center (20 Verified Answers)
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                Frequently Asked Questions
              </h1>
            </div>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search FAQ..."
                className="w-full sm:w-64 rounded-xl border border-white/10 bg-[#090913] pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="divide-y divide-white/10">
            {filtered.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.q} className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-bold text-white hover:text-amber-300"
                  >
                    <span>
                      {idx + 1}. {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-180 text-amber-300" : ""}`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed pr-6">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
