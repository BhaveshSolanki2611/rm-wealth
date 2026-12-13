"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";

export default function BasicVerificationPage() {
  const { user, refreshAuth } = useRM();
  const [fullName, setFullName] = useState<string | null>(null);
  const [mobile, setMobile] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [bep20Address, setBep20Address] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const effectiveFullName = fullName ?? user?.fullName ?? "";
  const effectiveMobile = mobile ?? user?.mobile ?? "";
  const effectiveCountry = country ?? user?.country ?? "India";
  const effectiveBep20 = bep20Address ?? user?.bep20Address ?? "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: "BASIC",
          fullName: effectiveFullName,
          mobile: effectiveMobile,
          country: effectiveCountry,
          bep20Address: effectiveBep20,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setMsg({ ok: false, text: json.error || "Validation error." });
      } else {
        await refreshAuth();
        setMsg({ ok: true, text: "Basic Verification & BEP20 withdrawal wallet saved!" });
      }
    } catch {
      setMsg({ ok: false, text: "Network error saving verification." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-2xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-extrabold text-white">Basic Verification & Payout Wallet</h1>
            <Link href="/Verification" className="text-xs text-amber-300 hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="h-3.5 w-3.5" /> Hub
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-slate-300">Account Email</label>
              <input
                disabled
                value={user?.email || ""}
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-slate-400"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-300">Full Legal Name</label>
              <input
                required
                value={effectiveFullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-300">Mobile Number</label>
                <input
                  required
                  value={effectiveMobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-300">Country</label>
                <input
                  required
                  value={effectiveCountry}
                  onChange={(e) => setCountry(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-300">USDT BEP20 Payout Wallet (0x... 40 hex chars)</label>
              <input
                required
                value={effectiveBep20}
                onChange={(e) => setBep20Address(e.target.value)}
                placeholder="0x742d35Cc6634C0532925a3b844Bc454e4438f44e"
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 font-mono-num text-xs text-white outline-none focus:border-violet-500"
              />
            </div>

            {msg && (
              <div
                className={`rounded-xl px-3.5 py-2.5 ${
                  msg.ok
                    ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                    : "border border-rose-500/35 bg-rose-500/15 text-rose-200"
                }`}
              >
                {msg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="btn-primary-rm w-full rounded-xl py-3 text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? "Saving..." : "Save Basic Verification"}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
