"use client";

import { useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { CompoundingCalculator } from "@/components/CompoundingCalculator";
import { PriceFlash } from "@/components/PriceFlash";
import { RMLogo } from "@/components/RMLogo";
import { SparklineSvg } from "@/components/SparklineSvg";
import { useRM } from "@/context/RMContext";
import { REFERRAL_TIERS } from "@/lib/constants";

gsap.registerPlugin(useGSAP);

export default function LandingPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { user, tickers, wsConnected, formatPrice } = useRM();

  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { duration: 0.65, ease: "power3.out" } });
      tl.from(".hero-stagger", { y: 24, opacity: 0, stagger: 0.08 })
        .from(".hero-panel", { y: 30, opacity: 0, scale: 0.98 }, "-=0.35");
    },
    { scope: rootRef }
  );

  const featuredTickers = tickers.slice(0, 4);
  const btc = tickers[0];

  return (
    <div ref={rootRef} className="min-h-screen bg-[#06060C] text-slate-100">
      {/* Ambient Radial Backdrops */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-violet-700/15 blur-[140px]" />
        <div className="absolute top-1/3 -right-40 h-[480px] w-[480px] rounded-full bg-amber-500/10 blur-[140px]" />
      </div>

      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-violet-500/15 bg-[#06060C]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <RMLogo href="/" />
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-300">
            <a href="#why" className="hover:text-amber-300 transition-colors">Why RM Wealth</a>
            <a href="#how" className="hover:text-amber-300 transition-colors">How It Works</a>
            <a href="#simulator" className="hover:text-amber-300 transition-colors">Compounding Math</a>
            <a href="#fees" className="hover:text-amber-300 transition-colors">Transparent Fees</a>
            <a href="#security" className="hover:text-amber-300 transition-colors">Architecture</a>
          </nav>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                href="/Home"
                className="btn-primary-rm inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
              >
                Open Terminal <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/Signin"
                  className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/Register"
                  className="btn-primary-rm inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
                >
                  Get Started <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:pt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="hero-stagger inline-flex items-center gap-2 rounded-full border border-violet-500/35 bg-violet-500/10 px-3.5 py-1 text-xs font-semibold text-violet-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>Synchronized Live Binance Feed • Paper Trading MVP</span>
            </div>

            <h1 className="hero-stagger text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
              Precision Perpetuals &{" "}
              <span className="bg-gradient-to-r from-violet-400 via-fuchsia-300 to-amber-300 bg-clip-text text-transparent">
                Ledger-First Wealth
              </span>
            </h1>

            <p className="hero-stagger text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              RM Wealth pairs a real-time WebSocket market engine across 17 live pairs with an
              immutable double-entry ledger, zero-fee internal wallet transfers, transparent pricing,
              and high-concurrency infrastructure.
            </p>

            <div className="hero-stagger flex flex-wrap gap-3">
              <Link
                href={user ? "/Futures" : "/Register"}
                className="btn-primary-rm inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold"
              >
                {user ? "Launch Trading Terminal" : "Create Paper Account (10,000 USDT)"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/Signin"
                className="inline-flex items-center gap-2 rounded-xl border border-violet-500/30 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-violet-500/10 transition-colors"
              >
                Try 1-Click Demo Account
              </Link>
            </div>

            <div className="hero-stagger grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {[
                ["17", "Synchronized Pairs"],
                ["125x", "Max Paper Leverage"],
                ["0%", "Deposit / Convert Fee"],
                ["1.00 USDT", "Flat Network Fee"],
              ].map(([val, lbl]) => (
                <div key={lbl} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <div className="font-mono-num text-lg font-extrabold text-amber-300">{val}</div>
                  <div className="text-[11px] text-slate-400">{lbl}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Synchronized Terminal Preview Card */}
          <div className="lg:col-span-6 hero-panel">
            <div className="gold-ring-card rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    Live Synchronized Feed ({wsConnected ? "WebSocket Active" : "REST"})
                  </div>
                  <div className="text-lg font-extrabold text-white mt-0.5">
                    {btc?.symbol || "BTCUSDT"} Perpetual
                  </div>
                </div>
                <div className="text-right">
                  <PriceFlash
                    price={btc?.lastPrice || 0}
                    formatted={`$${formatPrice(btc?.lastPrice || 0, "BTCUSDT")}`}
                    className="text-xl sm:text-2xl font-extrabold text-white"
                  />
                  <div
                    className={`font-mono-num text-xs font-bold ${
                      (btc?.priceChangePercent24h || 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {(btc?.priceChangePercent24h || 0) >= 0 ? "+" : ""}
                    {(btc?.priceChangePercent24h || 0).toFixed(2)}% (24h)
                  </div>
                </div>
              </div>

              {/* 4 Live Ticker Mini-Cards */}
              <div className="grid grid-cols-2 gap-3">
                {featuredTickers.map((tk) => {
                  const pos = tk.priceChangePercent24h >= 0;
                  return (
                    <Link
                      key={tk.symbol}
                      href={`/Futures?s=${tk.symbol}`}
                      className="rounded-2xl border border-white/10 bg-[#080812]/90 p-3 hover:border-violet-400/50 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{tk.base}/USDT</span>
                        <span
                          className={`font-mono-num text-[11px] font-bold ${
                            pos ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {pos ? "+" : ""}
                          {tk.priceChangePercent24h.toFixed(2)}%
                        </span>
                      </div>
                      <div className="mt-2 flex items-end justify-between gap-2">
                        <PriceFlash
                          price={tk.lastPrice}
                          formatted={`$${formatPrice(tk.lastPrice, tk.symbol)}`}
                          className="text-sm font-bold text-slate-100"
                        />
                        <SparklineSvg data={tk.sparkline} positive={pos} width={64} height={24} />
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Illustrative Account Preview (Transparently Labeled) */}
              <div className="rounded-2xl border border-violet-500/20 bg-[#070710] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Sample Portfolio View (Illustrative)</span>
                  <span className="rounded bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                    Double-Entry Verified
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono-num text-2xl font-extrabold text-white">$24,580.00</span>
                  <span className="font-mono-num text-xs text-emerald-400">Spot + Futures + Perpetual</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose RM Wealth (6 Architecture Pillars) */}
      <section id="why" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-300">
            Engineered Beyond Legacy Apps
          </span>
          <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-white">
            Why Traders Choose RM Wealth
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Built to eliminate divergent price feeds, opaque fees, and accounting drift.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: Activity,
              title: "Single Synchronized Feed",
              desc: "One Binance Futures WebSocket pub/sub source powers Landing, Home, Markets, and Trading Terminals simultaneously.",
            },
            {
              icon: Database,
              title: "Double-Entry ACID Ledger",
              desc: "Every deposit, convert, margin lock, trade PnL, and payout appends an immutable ledger row verified by automated reconciliation.",
            },
            {
              icon: Zap,
              title: "High-Traffic Multiplexer",
              desc: "O(1) upstream streams, TTL kline/depth ring buffers, and token-bucket rate limiting keep p99 latency low under burst load.",
            },
            {
              icon: Lock,
              title: "Zero Account Freeze Policy",
              desc: "Pending withdrawals lock only the requested USDT amount—your active trading terminal never freezes.",
            },
            {
              icon: ShieldCheck,
              title: "Validated KYC & Security",
              desc: "Strict document uniqueness rules, checksummed BEP20 validation, bcrypt hashing, and HttpOnly JWT sessions.",
            },
            {
              icon: BarChart3,
              title: "Interactive TradingView Charts",
              desc: "Live 1m to 1d candlestick charts, cumulative depth curves, Mark/Index overlays, and Limit/Market/Stop-Limit/TP-SL orders.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="glass-card rounded-2xl p-5 hover:border-violet-400/40 transition-colors">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 border border-violet-500/30 text-amber-300 mb-3">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works (4 Steps) */}
      <section id="how" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="glass-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-violet-300">
                Onboarding Flow
              </span>
              <h2 className="mt-1 text-2xl font-extrabold text-white">
                How RM Wealth Works End-to-End
              </h2>
            </div>
            <Link href="/Register" className="text-xs font-bold text-amber-300 hover:underline inline-flex items-center gap-1">
              Start Step 1 Now <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ["01", "Register & OTP", "Sign up with email, mobile, optional invite UID, and verify your 6-digit OTP to receive 10,000 Paper USDT."],
              ["02", "Verify & Bind BEP20", "Complete Basic Verification with your BSC BEP20 address and submit validated KYC documents."],
              ["03", "Fund & Convert", "Create BEP20 paper deposits in Spot and allocate funds seamlessly to Futures or Perpetual at 0% fee."],
              ["04", "Trade 17 Pairs Live", "Execute Limit, Market, Stop-Limit, and TP/SL contracts up to 125x against live Binance price feeds."],
            ].map(([num, title, desc]) => (
              <div key={num} className="rounded-2xl border border-white/10 bg-[#080812] p-4">
                <span className="font-mono-num text-xs font-bold text-amber-300">STEP {num}</span>
                <h3 className="mt-1.5 text-sm font-bold text-white">{title}</h3>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Compounding Scenario Simulator */}
      <section id="simulator" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <CompoundingCalculator />
      </section>

      {/* Transparent Fee & Referral Schedule */}
      <section id="fees" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card rounded-2xl p-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Layers className="h-4 w-4" /> Published Fee Schedule
            </div>
            <h3 className="mt-2 text-xl font-bold text-white">Zero Hidden Charges</h3>
            <div className="mt-4 divide-y divide-white/10 text-xs sm:text-sm">
              {[
                ["Deposit (Paper BEP20)", "0.00% (Free)"],
                ["Internal Convert (Spot / Futures / Perp)", "0.00% (Instant)"],
                ["Maker Limit Order Fee", "0.02%"],
                ["Taker Market Order Fee", "0.04%"],
                ["Withdrawal Network Fee (Flat)", "1.00 USDT (Min 10 USDT)"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between py-3">
                  <span className="text-slate-300">{k}</span>
                  <span className="font-mono-num font-bold text-emerald-300">{v}</span>
                </div>
              ))}
            </div>
          </div>

          <div id="security" className="glass-card rounded-2xl p-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-300">
              <Cpu className="h-4 w-4" /> Transparent Fee-Rebate Tiers
            </div>
            <h3 className="mt-2 text-xl font-bold text-white">Real-Fee Affiliate Sharing</h3>
            <p className="mt-1 text-xs text-slate-400">
              Referral rebates are funded strictly from actual trading fees paid by referred traders—never from user deposits.
            </p>
            <div className="mt-4 space-y-2.5">
              {REFERRAL_TIERS.map((tier) => (
                <div
                  key={tier.level}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#080812] px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <div>
                      <div className="font-bold text-white">
                        {tier.level} • {tier.name}
                      </div>
                      <div className="text-slate-400">{tier.bonusNote}</div>
                    </div>
                  </div>
                  <span className="font-mono-num text-sm font-extrabold text-amber-300">
                    {tier.feeRebatePct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-violet-500/15 bg-[#05050A] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <RMLogo href="/" />
            <p className="mt-2 text-xs text-slate-500 max-w-md">
              RM Wealth operates as a live-market paper-trading and derivatives simulation platform. Support:
              support@rmwealth.io
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-400">
            <Link href="/privacy" className="hover:text-amber-300">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-amber-300">Terms of Service</Link>
            <Link href="/risk" className="hover:text-amber-300">Risk Disclosure</Link>
            <Link href="/cookies" className="hover:text-amber-300">Cookie Policy</Link>
            <Link href="/SupportCenter" className="hover:text-amber-300">FAQ</Link>
            <Link href="/About" className="hover:text-amber-300">About</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
