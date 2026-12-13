"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileCheck2, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRM } from "@/context/RMContext";

export default function AdvanceVerificationPage() {
  const { user, kyc, refreshAuth } = useRM();
  const [dlNo, setDlNo] = useState<string | null>(null);
  const [passportNo, setPassportNo] = useState<string | null>(null);
  const [dlFile, setDlFile] = useState<string | null>(null);
  const [passportFile, setPassportFile] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const effectiveDlNo = dlNo ?? kyc?.driving_licence_no ?? "";
  const effectivePassportNo = passportNo ?? kyc?.passport_no ?? "";
  const effectiveDlFile = dlFile ?? kyc?.dl_document_name ?? "";
  const effectivePassportFile = passportFile ?? kyc?.passport_document_name ?? "";

  function downloadAgreement() {
    const content = [
      "RM WEALTH KYC & COMPLIANCE AGREEMENT",
      `User UID: ${user?.uid ?? ""}`,
      `User Email: ${user?.email ?? ""}`,
      `Date: ${new Date().toISOString()}`,
      "",
      "1. The applicant certifies that Driving Licence and Passport document numbers submitted are authentic, distinct, and belong solely to the account holder.",
      "2. RM Wealth validates uniqueness between document fields and queues submissions for manual compliance review.",
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rm-wealth-kyc-agreement-uid-${user?.uid || "user"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: "ADVANCED",
          drivingLicenceNo: effectiveDlNo,
          passportNo: effectivePassportNo,
          dlDocumentName: effectiveDlFile || "driving_licence_upload.png",
          passportDocumentName: effectivePassportFile || "passport_upload.png",
          agreedTerms: agreed,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setMsg({ ok: false, text: json.error || "KYC submission rejected." });
      } else {
        await refreshAuth();
        setMsg({ ok: true, text: "Documents validated and queued for compliance review!" });
      }
    } catch {
      setMsg({ ok: false, text: "Network error submitting KYC." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="p-3 sm:p-6 max-w-2xl mx-auto space-y-5">
        <div className="glass-card rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-extrabold text-white">Advanced KYC Verification</h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Status: <strong className="text-amber-300">{kyc?.advanced_status || "NOT_SUBMITTED"}</strong>
              </p>
            </div>
            <Link href="/Verification" className="text-xs text-amber-300 hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="h-3.5 w-3.5" /> Hub
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-300">Driving Licence Number</label>
                <input
                  required
                  value={effectiveDlNo}
                  onChange={(e) => setDlNo(e.target.value)}
                  placeholder="DL-MH14-20210049182"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2.5 font-mono-num text-white outline-none focus:border-violet-500"
                />
                <label className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-violet-500/40 bg-violet-500/5 px-3 py-2.5 cursor-pointer hover:bg-violet-500/10">
                  <Upload className="h-4 w-4 text-violet-300 shrink-0" />
                  <span className="truncate text-slate-300">{effectiveDlFile || "Upload Driving Licence image"}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => setDlFile(e.target.files?.[0]?.name || "")}
                  />
                </label>
              </div>

              <div>
                <label className="font-semibold text-slate-300">Passport Number (Must Differ)</label>
                <input
                  required
                  value={effectivePassportNo}
                  onChange={(e) => setPassportNo(e.target.value)}
                  placeholder="Z4918204"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2.5 font-mono-num text-white outline-none focus:border-violet-500"
                />
                <label className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 px-3 py-2.5 cursor-pointer hover:bg-amber-500/10">
                  <Upload className="h-4 w-4 text-amber-300 shrink-0" />
                  <span className="truncate text-slate-300">{effectivePassportFile || "Upload Passport bio page"}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => setPassportFile(e.target.files?.[0]?.name || "")}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080812] p-3">
              <span className="text-slate-300">Download & review the KYC compliance declaration</span>
              <button
                type="button"
                onClick={downloadAgreement}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 font-semibold text-amber-300 hover:bg-white/[0.05]"
              >
                <Download className="h-3.5 w-3.5" /> Agreement (.txt)
              </button>
            </div>

            <label className="flex items-start gap-2.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 accent-violet-500"
              />
              <span>
                I certify both documents are authentic, unique, and belong to me, and consent to compliance review.
              </span>
            </label>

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
              disabled={submitting}
              className="btn-primary-rm w-full rounded-xl py-3 text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <FileCheck2 className="h-4 w-4" />
              {submitting ? "Validating..." : "Submit KYC Documents"}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
