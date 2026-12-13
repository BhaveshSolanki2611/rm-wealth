"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { RMLogo } from "@/components/RMLogo";
import { useRM } from "@/context/RMContext";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth } = useRM();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [inviteCode, setInviteCode] = useState(() => searchParams.get("c") || "");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [country, setCountry] = useState("India");
  const [otpCode, setOtpCode] = useState("");
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strengthScore = useMemo(() => {
    let s = 0;
    if (password.length >= 8) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[0-9]/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;
    return s;
  }, [password]);

  async function requestOtp() {
    setError(null);
    if (!fullName.trim() || !email.trim() || !mobile.trim()) {
      setError("Complete full name, email, and mobile number.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: email, purpose: "REGISTER" }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Could not send verification code.");
        return;
      }
      setSandboxOtp(json.data.sandboxOtpPreview);
      setStep(2);
    } catch {
      setError("Network error requesting OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function submitRegister() {
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!agreedTerms) {
      setError("Please accept Terms & Risk Disclosure.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          mobile,
          country,
          inviteCode,
          otpCode,
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Registration failed.");
        return;
      }
      await refreshAuth();
      router.push("/Home");
    } catch {
      setError("Network error completing registration.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Create RM Wealth Account</h1>
        <p className="text-xs text-slate-400 mt-1">
          Includes an automatic 10,000 USDT Paper-Trading Sandbox Allocation.
        </p>
      </div>

      {/* 3-Step Progress Indicator */}
      <div className="grid grid-cols-3 gap-2">
        {[
          [1, "Account"],
          [2, "Verify OTP"],
          [3, "Secure"],
        ].map(([num, label]) => (
          <div
            key={num}
            className={`rounded-xl border px-2.5 py-2 text-center text-xs font-bold ${
              step >= Number(num)
                ? "border-violet-500/50 bg-violet-500/15 text-amber-300"
                : "border-white/10 bg-white/[0.02] text-slate-500"
            }`}
          >
            {num}. {label}
          </div>
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold text-slate-300">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Mehta"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-300">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300">Mobile</label>
              <input
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+919876543210"
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300">Country</label>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-300">Invite UID (Optional)</label>
            <input
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="e.g. 10001"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 font-mono-num text-sm text-white outline-none focus:border-violet-500"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void requestOtp()}
            className="btn-primary-rm w-full rounded-xl py-3 text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            {loading ? "Sending OTP..." : "Continue to OTP Verification"} <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          {sandboxOtp && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-200">
              <strong>Sandbox OTP Inbox:</strong> Your 6-digit code for <strong>{email}</strong> is{" "}
              <span className="font-mono-num text-base font-extrabold text-white ml-1">{sandboxOtp}</span>
            </div>
          )}
          <div>
            <label className="text-xs font-semibold text-slate-300">Enter 6-Digit Verification Code</label>
            <input
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="000000"
              className="mt-1.5 w-full rounded-xl border border-violet-500/30 bg-[#090913] px-4 py-3 text-center font-mono-num text-xl font-extrabold tracking-[0.4em] text-amber-300 outline-none focus:border-amber-400"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-slate-300"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                if (otpCode.trim().length !== 6) {
                  setError("Enter all 6 digits.");
                  return;
                }
                setError(null);
                setStep(3);
              }}
              className="btn-primary-rm flex-1 rounded-xl py-2.5 text-sm font-bold"
            >
              Verify & Set Password
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
            {/* 4-Bar Strength Meter */}
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((bar) => (
                <div
                  key={bar}
                  className={`h-1.5 rounded-full transition-colors ${
                    strengthScore >= bar
                      ? strengthScore >= 3
                        ? "bg-emerald-400"
                        : "bg-amber-400"
                      : "bg-white/10"
                  }`}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={agreedTerms}
              onChange={(e) => setAgreedTerms(e.target.checked)}
              className="mt-0.5 accent-violet-500"
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="text-amber-300 underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/risk" className="text-amber-300 underline">
                Risk Disclosure
              </Link>{" "}
              and acknowledge this is a paper-trading platform.
            </span>
          </label>

          <button
            type="button"
            disabled={loading}
            onClick={() => void submitRegister()}
            className="btn-primary-rm w-full rounded-xl py-3 text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4" />
            {loading ? "Creating Account..." : "Complete Registration"}
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="text-center text-xs text-slate-400 pt-2 border-t border-white/10">
        Already have an account?{" "}
        <Link href="/Signin" className="font-bold text-amber-300 hover:underline">
          Sign In
        </Link>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-[#06060C] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-center">
          <RMLogo href="/" />
        </div>
        <Suspense fallback={<div className="glass-card rounded-3xl p-8 text-center text-xs text-slate-400">Loading registration...</div>}>
          <RegisterForm />
        </Suspense>
        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-violet-400" />
          Protected with bcrypt hashing & rate-limited OTP verification
        </div>
      </div>
    </div>
  );
}
