"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { RMLogo } from "@/components/RMLogo";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function sendResetOtp() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: email, purpose: "FORGOT_PASSWORD" }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Failed to send OTP.");
        return;
      }
      setSandboxOtp(json.data.sandboxOtpPreview);
      setStep(2);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otpCode, newPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Reset failed.");
        return;
      }
      setDone(true);
      setTimeout(() => router.push("/Signin"), 1500);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#06060C] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-center">
          <RMLogo href="/" />
        </div>
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-amber-300" />
            <h1 className="text-xl font-extrabold text-white">Reset Password</h1>
          </div>

          {done ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-xs text-emerald-200">
              Password updated! Redirecting to Sign In...
            </div>
          ) : (
            <>
              {step === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Registered Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="demo@rmwealth.com"
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void sendResetOtp()}
                    className="btn-primary-rm w-full rounded-xl py-2.5 text-sm font-bold"
                  >
                    {loading ? "Sending..." : "Send 6-Digit OTP"}
                  </button>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  {sandboxOtp && (
                    <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                      Sandbox OTP: <strong className="font-mono-num text-white">{sandboxOtp}</strong>
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-slate-300">6-Digit OTP (valid 10m)</label>
                    <input
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-center font-mono-num text-lg text-amber-300 outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="btn-primary-rm w-full rounded-xl py-2.5 text-sm font-bold"
                  >
                    Continue
                  </button>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300">New Password</label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void resetPassword()}
                    className="btn-primary-rm w-full rounded-xl py-2.5 text-sm font-bold"
                  >
                    {loading ? "Updating..." : "Save New Password"}
                  </button>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                  {error}
                </div>
              )}
            </>
          )}

          <div className="text-center text-xs text-slate-400">
            <Link href="/Signin" className="text-violet-300 hover:underline">
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
