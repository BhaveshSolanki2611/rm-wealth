"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, Sparkles } from "lucide-react";
import { RMLogo } from "@/components/RMLogo";
import { useRM } from "@/context/RMContext";

export default function SigninPage() {
  const router = useRouter();
  const { refreshAuth } = useRM();

  const [mode, setMode] = useState<"EMAIL" | "MOBILE">("EMAIL");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function doLogin(idVal: string, pwdVal: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: idVal, password: pwdVal, rememberMe }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Invalid credentials.");
        return;
      }
      await refreshAuth();
      router.push(json.data.user.role === "ADMIN" ? "/Admin" : "/Home");
    } catch {
      setError("Connection error signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#06060C] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <RMLogo href="/" />
        </div>

        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-2xl font-extrabold text-white">Welcome Back</h1>
            <p className="text-xs text-slate-400 mt-1">
              Sign in to access your RM Wealth trading terminal & double-entry ledger.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[0.04] p-1 text-xs">
            <button
              type="button"
              onClick={() => setMode("EMAIL")}
              className={`rounded-lg py-2 font-semibold inline-flex items-center justify-center gap-1.5 ${
                mode === "EMAIL" ? "bg-violet-600 text-white" : "text-slate-400"
              }`}
            >
              <Mail className="h-3.5 w-3.5" /> Email
            </button>
            <button
              type="button"
              onClick={() => setMode("MOBILE")}
              className={`rounded-lg py-2 font-semibold inline-flex items-center justify-center gap-1.5 ${
                mode === "MOBILE" ? "bg-violet-600 text-white" : "text-slate-400"
              }`}
            >
              <Phone className="h-3.5 w-3.5" /> Mobile
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void doLogin(identifier, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="text-xs font-semibold text-slate-300">
                {mode === "EMAIL" ? "Email Address" : "Mobile Number"}
              </label>
              <input
                type={mode === "EMAIL" ? "email" : "tel"}
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={mode === "EMAIL" ? "trader@rmwealth.io" : "+919876543210"}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#090913] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300">Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPwd ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/10 bg-[#090913] pl-3.5 pr-10 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="accent-violet-500 rounded"
                />
                Remember me (14d)
              </label>
              <Link href="/ForgotPassword" className="text-amber-300 hover:underline font-medium">
                Forgot password?
              </Link>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary-rm w-full rounded-xl py-3 text-sm font-bold disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Lock className="h-4 w-4" />
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>

          {/* 1-Click Paper Sandbox Demo Accounts */}
          <div className="border-t border-white/10 pt-4 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3.5 w-3.5" /> Instant Paper-Trading Demo Logins
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setIdentifier("demo@rmwealth.com");
                  setPassword("Demo@12345");
                  void doLogin("demo@rmwealth.com", "Demo@12345");
                }}
                className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-bold text-violet-200 hover:bg-violet-500/20"
              >
                Demo Trader
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setIdentifier("admin@rmwealth.com");
                  setPassword("Admin@12345");
                  void doLogin("admin@rmwealth.com", "Admin@12345");
                }}
                className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/20 inline-flex items-center justify-center gap-1"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Demo Admin
              </button>
            </div>
          </div>

          <div className="text-center text-xs text-slate-400">
            New to RM Wealth?{" "}
            <Link href="/Register" className="font-bold text-amber-300 hover:underline">
              Create account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
