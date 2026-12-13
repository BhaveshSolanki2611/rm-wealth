"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";

export default function VerificationHubPage() {
  const { user, kyc } = useRM();

  const basicDone = Boolean(kyc?.basic_completed);
  const advStatus = kyc?.advanced_status || "NOT_SUBMITTED";

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-3xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-6 space-y-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase text-violet-300">
              <ShieldCheck className="h-4 w-4" /> Identity & Payout Verification
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1">Verification Hub</h1>
            <p className="text-xs text-slate-400 mt-1">
              Complete Basic Verification to store your BEP20 payout wallet, then submit distinct identity documents for
              Advanced KYC review.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-white/10 bg-[#080812] p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-amber-300">Step 1</span>
                  {basicDone ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Completed
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                      Required
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-base font-bold text-white">Basic Verification</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Full name, mobile number, country, and your verified BSC BEP20 withdrawal address.
                </p>
                {user?.bep20Address && (
                  <div className="mt-3 rounded-lg bg-white/[0.03] px-2.5 py-1.5 font-mono-num text-[10px] text-slate-300 truncate">
                    {user.bep20Address}
                  </div>
                )}
              </div>
              <Link
                href="/BasicVerification"
                className="btn-primary-rm inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold"
              >
                {basicDone ? "Update Basic Info" : "Complete Step 1"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#080812] p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-violet-300">Step 2</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      advStatus === "APPROVED"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : advStatus === "PENDING"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-slate-700/60 text-slate-300"
                    }`}
                  >
                    <Clock className="h-3 w-3" /> {advStatus}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold text-white">Advanced KYC</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Submit distinct Driving Licence and Passport document numbers with upload verification and Admin review.
                </p>
                {kyc?.review_note && (
                  <div className="mt-3 rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300">
                    Note: {kyc.review_note}
                  </div>
                )}
              </div>
              <Link
                href="/AdvanceVerification"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-600/20 py-2.5 text-xs font-bold text-violet-200 hover:bg-violet-600/30"
              >
                {advStatus === "APPROVED" ? "View Documents" : "Proceed to Step 2"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
