import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RMLogo } from "./RMLogo";

export function LegalLayout({
  title,
  effectiveDate,
  sections,
}: {
  title: string;
  effectiveDate: string;
  sections: Array<{ heading: string; body: string }>;
}) {
  return (
    <div className="min-h-screen bg-[#06060C] text-slate-200">
      <header className="border-b border-violet-500/15 bg-[#080812]/90 px-4 py-4">
        <div className="mx-auto max-w-4xl flex items-center justify-between">
          <RMLogo href="/" />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to RM Wealth
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-white/10 pb-4">
            <span className="text-[11px] font-bold uppercase tracking-widest text-violet-300">
              RM Wealth Governance & Compliance
            </span>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-white">{title}</h1>
            <p className="mt-1 text-xs text-slate-400">Effective Date: {effectiveDate} • Contact: support@rmwealth.io</p>
          </div>
          <div className="space-y-5">
            {sections.map((sec) => (
              <section key={sec.heading} className="space-y-1.5">
                <h2 className="text-sm sm:text-base font-bold text-amber-300">{sec.heading}</h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{sec.body}</p>
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
