"use client";

import Link from "next/link";
import { ArrowLeft, Check, Globe } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/lib/constants";

export default function LanguagePage() {
  const { language, setLanguage } = useRM();

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-2xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="inline-flex items-center gap-2 text-sm font-extrabold text-white">
              <Globe className="h-4 w-4 text-amber-300" /> Select Interface Language (11)
            </div>
            <Link href="/Settings" className="text-xs text-amber-300 hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="h-3.5 w-3.5" /> Settings
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => void setLanguage(lang.code as LanguageCode)}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                    active
                      ? "border-violet-500 bg-violet-600/20 text-white"
                      : "border-white/10 bg-[#080812] text-slate-300 hover:border-violet-500/40"
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold">{lang.name}</div>
                    <div className="text-[11px] text-slate-400">{lang.native}</div>
                  </div>
                  {active && <Check className="h-4 w-4 text-amber-300" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
