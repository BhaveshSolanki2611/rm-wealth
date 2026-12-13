"use client";

import Link from "next/link";
import { ChevronRight, Globe, KeyRound, LogOut, Settings, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";
import { CURRENCIES, SUPPORTED_LANGUAGES, type CurrencyCode } from "@/lib/constants";

export default function SettingsPage() {
  const { user, currency, setCurrency, language, signOut } = useRM();
  const activeLang = SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-2xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-amber-300">
            <Settings className="h-4 w-4" /> Preferences & Security
          </div>
          <h1 className="text-xl font-extrabold text-white">Account Settings</h1>

          <div className="divide-y divide-white/10 text-xs sm:text-sm">
            <Link
              href="/Language"
              className="flex items-center justify-between py-3.5 hover:text-amber-300 transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 text-slate-200">
                <Globe className="h-4 w-4 text-violet-400" /> Language
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                {activeLang.name} ({activeLang.native}) <ChevronRight className="h-4 w-4" />
              </span>
            </Link>

            <div className="flex items-center justify-between py-3.5">
              <span className="text-slate-200 font-medium">Display Denomination</span>
              <select
                value={currency}
                onChange={(e) => void setCurrency(e.target.value as CurrencyCode)}
                className="rounded-xl border border-violet-500/30 bg-[#090913] px-3 py-1.5 text-xs font-bold text-amber-300 outline-none"
              >
                {Object.entries(CURRENCIES).map(([code, cfg]) => (
                  <option key={code} value={code}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </div>

            <Link
              href="/updatepassword"
              className="flex items-center justify-between py-3.5 hover:text-amber-300 transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 text-slate-200">
                <KeyRound className="h-4 w-4 text-violet-400" /> Update Password
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              href="/Verification"
              className="flex items-center justify-between py-3.5 hover:text-amber-300 transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 text-slate-200">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> KYC Verification
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>

            <div className="flex items-center justify-between py-3.5">
              <span className="text-slate-400">Account UID & Role</span>
              <span className="font-mono-num text-white font-bold">
                {user?.uid} ({user?.role})
              </span>
            </div>

            <div className="flex items-center justify-between py-3.5">
              <span className="text-slate-400">App Version</span>
              <span className="font-mono-num text-violet-300 font-bold">v2.4.0 (Live-WS)</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full rounded-xl border border-rose-500/35 bg-rose-500/10 py-3 text-xs font-bold text-rose-300 hover:bg-rose-500/20 inline-flex items-center justify-center gap-2"
          >
            <LogOut className="h-4 w-4" /> Sign Out of RM Wealth
          </button>
        </div>
      </div>
    </AppShell>
  );
}
