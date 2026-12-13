"use client";

import { useEffect, useState } from "react";
import { Award, Check, Copy, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CompoundingCalculator } from "@/components/CompoundingCalculator";

interface ReferralData {
  inviteCode: string;
  tierLevel: string;
  tierName: string;
  feeRebatePct: number;
  tiers: Array<{ level: string; name: string; minActiveReferrals: number; feeRebatePct: number; bonusNote: string }>;
  referredCount: number;
  totalRebatesEarned: number;
  referredUsers: Array<{ uid: number; maskedEmail: string; tierLevel: string; joinedAt: string }>;
}

export default function ShareFriendsPage() {
  const [data, setData] = useState<ReferralData | null>(null);
  const [tab, setTab] = useState<"INVITE" | "RULES" | "SIMULATOR">("INVITE");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/referrals", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setData(j.data);
      })
      .catch(() => {});
  }, []);

  const inviteLink =
    typeof window !== "undefined" && data
      ? `${window.location.origin}/Register?c=${data.inviteCode}`
      : "";

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-5xl mx-auto space-y-5">
        <div className="gold-ring-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase text-amber-300">
              <Award className="h-4 w-4" /> Transparent Fee-Rebate Program
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
              Invite Code: <span className="font-mono-num text-violet-300">{data?.inviteCode || "..."}</span>
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Current Rank: <strong>{data?.tierLevel} ({data?.tierName})</strong> •{" "}
              <strong className="text-emerald-300">{data?.feeRebatePct ?? 15}%</strong> trading-fee share
            </p>
          </div>
          <div className="flex gap-3">
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-2.5 text-center">
              <div className="text-[10px] text-slate-400">Referrals</div>
              <div className="font-mono-num text-lg font-extrabold text-white">{data?.referredCount ?? 0}</div>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-2.5 text-center">
              <div className="text-[10px] text-slate-400">Rebates Earned</div>
              <div className="font-mono-num text-lg font-extrabold text-emerald-400">
                ${(data?.totalRebatesEarned ?? 0).toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          {(
            [
              ["INVITE", "Invite & Network"],
              ["RULES", "Published Tier Economics"],
              ["SIMULATOR", "Compounding Calculator"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${
                tab === k ? "bg-violet-600 text-white" : "glass-card text-slate-400 hover:text-white"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {tab === "INVITE" && (
          <div className="glass-card rounded-2xl p-5 space-y-5">
            <div>
              <label className="text-xs font-semibold text-slate-300">Your Shareable Referral Link</label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  readOnly
                  value={inviteLink}
                  className="flex-1 rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 font-mono-num text-xs text-slate-200 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(inviteLink);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="btn-primary-rm inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied" : "Copy Link"}
                </button>
              </div>
            </div>

            <div>
              <h2 className="text-sm font-bold text-white inline-flex items-center gap-2 mb-3">
                <Users className="h-4 w-4 text-violet-400" /> Referred Accounts
              </h2>
              {!data?.referredUsers.length ? (
                <div className="rounded-xl border border-white/5 bg-[#080812] p-6 text-center text-xs text-slate-500">
                  No referred traders yet. Share your `/Register?c={data?.inviteCode}` link!
                </div>
              ) : (
                <div className="divide-y divide-white/5 text-xs font-mono-num">
                  {data.referredUsers.map((u) => (
                    <div key={u.uid} className="py-2.5 flex justify-between">
                      <span className="text-white">
                        UID {u.uid} <span className="text-slate-400">({u.maskedEmail})</span>
                      </span>
                      <span className="text-amber-300">
                        {u.tierLevel} • {u.joinedAt}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "RULES" && (
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white">Published Fee-Rebate Rules (Zero Hidden Maths)</h2>
            <p className="text-xs text-slate-400">
              Every rebate is computed directly from verified Maker (0.02%) and Taker (0.04%) trading fees paid by
              invited traders and logged in `ledger_entries` as `REFERRAL_REBATE`.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500 border-b border-white/10">
                  <tr>
                    <th className="py-2 pr-3">Tier</th>
                    <th className="py-2 pr-3">Rank</th>
                    <th className="py-2 pr-3">Min Active Referrals</th>
                    <th className="py-2 pr-3">Fee Rebate</th>
                    <th className="py-2">Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(data?.tiers || []).map((t) => (
                    <tr key={t.level}>
                      <td className="py-3 pr-3 font-mono-num font-bold text-amber-300">{t.level}</td>
                      <td className="py-3 pr-3 font-bold text-white">{t.name}</td>
                      <td className="py-3 pr-3 font-mono-num text-slate-300">{t.minActiveReferrals}</td>
                      <td className="py-3 pr-3 font-mono-num font-bold text-emerald-400">{t.feeRebatePct}%</td>
                      <td className="py-3 text-slate-400">{t.bonusNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "SIMULATOR" && <CompoundingCalculator />}
      </div>
    </AppShell>
  );
}
