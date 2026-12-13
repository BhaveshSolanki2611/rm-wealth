"use client";

import { ExternalLink, MessageCircle, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";

const CHANNELS = [
  { name: "RM Wealth Official X (Twitter)", handle: "@RMWealthHQ", desc: "Real-time release notes, market structure updates, and engineering logs.", url: "https://x.com" },
  { name: "RM Wealth Telegram Community", handle: "t.me/RMWealthOfficial", desc: "Trader discussions, feature requests, and paper-trading tournaments.", url: "https://t.me" },
  { name: "RM Wealth YouTube Briefings", handle: "youtube.com/@RMWealth", desc: "Platform walkthroughs, chart analysis tutorials, and risk management guides.", url: "https://youtube.com" },
  { name: "RM Wealth Instagram", handle: "@rmwealth.terminal", desc: "Weekly platform metrics and visual updates.", url: "https://instagram.com" },
];

export default function CommunityPage() {
  return (
    <AppShell requireAuth={false}>
      <div className="p-3 sm:p-6 max-w-4xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-6 space-y-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase text-violet-300">
              <Users className="h-4 w-4" /> Unified Brand Channels
            </div>
            <h1 className="text-2xl font-extrabold text-white mt-1">RM Wealth Community</h1>
            <p className="text-xs text-slate-400 mt-1">
              Connect with RM Wealth across verified social channels. We never DM users asking for private keys or seed phrases.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {CHANNELS.map((c) => (
              <a
                key={c.name}
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl border border-white/10 bg-[#080812] p-5 hover:border-amber-400/40 transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">{c.name}</span>
                    <ExternalLink className="h-4 w-4 text-amber-300" />
                  </div>
                  <div className="mt-1 font-mono-num text-xs text-violet-300">{c.handle}</div>
                  <p className="mt-2 text-xs text-slate-400">{c.desc}</p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                  <MessageCircle className="h-3.5 w-3.5" /> Official Channel
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
