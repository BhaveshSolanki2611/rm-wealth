"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound } from "lucide-react";
import { AppShell } from "@/components/AppShell";

export default function UpdatePasswordPage() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (newPassword.length < 8) {
      setMsg({ ok: false, text: "New password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg({ ok: false, text: "New password and confirmation do not match." });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setMsg({ ok: false, text: json.error || "Password update failed." });
      } else {
        setMsg({ ok: true, text: "Password updated securely." });
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setMsg({ ok: false, text: "Network error." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-lg mx-auto">
        <div className="glass-card rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-base font-extrabold text-white">
              <KeyRound className="h-4 w-4 text-amber-300" /> Update Password
            </div>
            <Link href="/Settings" className="text-xs text-amber-300 hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="h-3.5 w-3.5" /> Settings
            </Link>
          </div>

          <form onSubmit={handleUpdate} className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-slate-300">Current Password</label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-300">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-300">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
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
              className="btn-primary-rm w-full rounded-xl py-3 text-sm font-bold disabled:opacity-50"
            >
              {saving ? "Saving..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
