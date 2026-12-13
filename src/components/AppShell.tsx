"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeftRight,
  Award,
  BarChart2,
  Coins,
  FileText,
  Globe,
  HelpCircle,
  History,
  Home,
  Info,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useRM } from "@/context/RMContext";
import { CURRENCIES, type CurrencyCode } from "@/lib/constants";
import { RMLogo } from "./RMLogo";

const PRIMARY_TABS = [
  { href: "/Home", labelKey: "home", icon: Home },
  { href: "/MarketsReports", labelKey: "markets", icon: BarChart2 },
  { href: "/Futures", labelKey: "futures", icon: TrendingUp },
  { href: "/Market_Data", labelKey: "perpetual", icon: Activity },
  { href: "/Assets", labelKey: "assets", icon: Wallet },
];

const MORE_LINKS = [
  { href: "/DepositNow", label: "Deposit USDT", icon: Coins },
  { href: "/DepositOrderRecord", label: "Deposit Orders", icon: FileText },
  { href: "/WithdrawalNow", label: "Withdraw USDT", icon: ArrowLeftRight },
  { href: "/WithdrawalRecord", label: "Withdrawal History", icon: History },
  { href: "/Convert", label: "Convert Wallets", icon: ArrowLeftRight },
  { href: "/WalletHistory", label: "Ledger History", icon: History },
  { href: "/Verification", label: "KYC Verification", icon: ShieldCheck },
  { href: "/ShareFriends", label: "Share & Referrals", icon: Award },
  { href: "/MembersComplain", label: "Support Tickets", icon: MessageSquare },
  { href: "/SupportCenter", label: "FAQ & Help Center", icon: HelpCircle },
  { href: "/About", label: "About RM Wealth", icon: Info },
  { href: "/Community", label: "Community", icon: Users },
  { href: "/Settings", label: "Settings", icon: Settings },
  { href: "/Language", label: "Language (11)", icon: Globe },
  { href: "/updatepassword", label: "Change Password", icon: KeyRound },
];

export function AppShell({
  children,
  requireAuth = true,
}: {
  children: React.ReactNode;
  requireAuth?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authLoading, wsConnected, currency, setCurrency, signOut, t } = useRM();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (requireAuth && !authLoading && !user) {
      router.replace("/Signin");
    }
  }, [requireAuth, authLoading, user, router]);

  if (requireAuth && (authLoading || !user)) {
    return (
      <div className="min-h-screen bg-[#06060C] flex flex-col items-center justify-center gap-4">
        <RMLogo href="/" />
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="h-2.5 w-2.5 rounded-full bg-violet-500 animate-ping" />
          Syncing RM Wealth session & live feeds...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06060C] text-slate-100 flex flex-col">
      {/* Top Desktop & Mobile Header */}
      <header className="sticky top-0 z-40 h-14 border-b border-violet-500/15 bg-[#080812]/90 backdrop-blur-xl px-3 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation drawer"
            className="lg:hidden rounded-lg border border-white/10 bg-white/[0.04] p-2 text-slate-300 hover:text-white"
          >
            <Menu className="h-4 w-4" />
          </button>
          <RMLogo href={user ? "/Home" : "/"} />
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
              wsConnected
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-300"
            }`}
          >
            {wsConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {wsConnected ? "LIVE BINANCE FEED" : "REST SYNC"}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Currency Quick Switcher */}
          <select
            value={currency}
            onChange={(e) => void setCurrency(e.target.value as CurrencyCode)}
            aria-label="Display currency"
            className="rounded-lg border border-violet-500/25 bg-[#101020] px-2 py-1 text-xs font-semibold text-amber-300 outline-none cursor-pointer"
          >
            {Object.entries(CURRENCIES).map(([code, cfg]) => (
              <option key={code} value={code}>
                {cfg.label}
              </option>
            ))}
          </select>

          {user?.role === "ADMIN" && (
            <Link
              href="/Admin"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Admin
            </Link>
          )}

          {user && (
            <div className="hidden md:flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1 text-xs">
              <span className="text-slate-400">UID</span>
              <span className="font-mono-num font-bold text-violet-300">{user.uid}</span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-200 max-w-[120px] truncate">{user.fullName}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-violet-500/25 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/20"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            All Routes
          </button>

          {user && (
            <button
              type="button"
              onClick={() => void signOut()}
              title="Sign Out"
              className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 hover:text-rose-300 hover:border-rose-500/30 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden lg:flex w-56 shrink-0 flex-col border-r border-violet-500/15 bg-[#080812]/80 px-3 py-4 gap-1 overflow-y-auto">
          <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Terminal & Markets
          </div>
          {PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-gradient-to-r from-violet-600/30 to-amber-500/15 text-white border border-violet-500/40 shadow-[0_0_16px_rgba(139,92,246,0.18)]"
                    : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-amber-300" : "text-slate-400"}`} />
                {t(item.labelKey)}
              </Link>
            );
          })}

          <div className="px-2 pt-4 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Cashier & Ledger
          </div>
          {MORE_LINKS.slice(0, 6).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? "bg-violet-600/25 text-amber-200 border border-violet-500/30"
                    : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}

          <div className="px-2 pt-4 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Account & Compliance
          </div>
          {MORE_LINKS.slice(6).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? "bg-violet-600/25 text-amber-200 border border-violet-500/30"
                    : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}

          {user?.role === "ADMIN" && (
            <Link
              href="/Admin"
              className={`mt-3 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold border ${
                pathname === "/Admin"
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "border-amber-500/25 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              Admin & Risk Console
            </Link>
          )}
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 pb-20 lg:pb-8">{children}</main>
      </div>

      {/* Mobile 5-Tab Bottom Navigation (NexOne Parity) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-violet-500/20 bg-[#080814]/95 backdrop-blur-xl grid grid-cols-5 px-1">
        {PRIMARY_TABS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                active ? "text-amber-300" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <div
                className={`rounded-lg p-1 ${
                  active ? "bg-violet-600/30 text-amber-300" : ""
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <span className="truncate max-w-full">{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </nav>

      {/* Slide-out More / Account Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[85vw] h-full bg-[#0B0B16] border-r border-violet-500/25 p-5 overflow-y-auto flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <RMLogo href={user ? "/Home" : "/"} />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg border border-white/10 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {user && (
              <div className="gold-ring-card rounded-xl p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{user.fullName}</span>
                  <span className="rounded bg-violet-500/25 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-300">
                    {user.tierLevel}
                  </span>
                </div>
                <div className="mt-1 text-slate-400">{user.email}</div>
                <div className="mt-1.5 font-mono-num text-violet-300">UID: {user.uid}</div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-1">
              {[...PRIMARY_TABS.map((p) => ({ href: p.href, label: t(p.labelKey), icon: p.icon })), ...MORE_LINKS].map(
                (item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium ${
                        active
                          ? "bg-violet-600/25 text-amber-200 border border-violet-500/30"
                          : "text-slate-300 hover:bg-white/[0.05]"
                      }`}
                    >
                      <Icon className="h-4 w-4 text-violet-400" />
                      {item.label}
                    </Link>
                  );
                }
              )}
              {user?.role === "ADMIN" && (
                <Link
                  href="/Admin"
                  onClick={() => setDrawerOpen(false)}
                  className="mt-2 flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200"
                >
                  <ShieldAlert className="h-4 w-4" />
                  Admin & Risk Console
                </Link>
              )}
            </div>

            <div className="mt-auto pt-4 border-t border-white/10 text-[11px] text-slate-500 flex items-center justify-between">
              <span>RM Wealth v2.4.0</span>
              <Link href="/risk" className="text-violet-400 hover:underline">
                Risk Disclosure
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
