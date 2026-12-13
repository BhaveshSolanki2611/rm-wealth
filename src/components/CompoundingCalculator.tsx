"use client";

import { useMemo, useState } from "react";
import { Calculator, Info, TrendingUp } from "lucide-react";

const SEED_AMOUNTS = [200, 500, 1000, 3000, 5000, 10000];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export function CompoundingCalculator({ compact = false }: { compact?: boolean }) {
  const [monthlyRatePct, setMonthlyRatePct] = useState(8);
  const [customPrincipal, setCustomPrincipal] = useState(1000);

  const matrix = useMemo(() => {
    const r = monthlyRatePct / 100;
    return SEED_AMOUNTS.map((principal) => ({
      principal,
      months: MONTHS.map((m) => Math.round(principal * Math.pow(1 + r, m))),
    }));
  }, [monthlyRatePct]);

  const customCurve = useMemo(() => {
    const r = monthlyRatePct / 100;
    return MONTHS.map((m) => ({
      month: m,
      value: Math.round(customPrincipal * Math.pow(1 + r, m)),
    }));
  }, [customPrincipal, monthlyRatePct]);

  const month12Custom = customCurve[customCurve.length - 1]?.value ?? customPrincipal;

  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6 border border-violet-500/20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <Calculator className="h-3.5 w-3.5" />
            Interactive Compounding Scenario Simulator
          </div>
          <h3 className="mt-2 text-lg sm:text-xl font-bold text-white">
            12-Month Mathematical Growth Matrix
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Model theoretical portfolio compounding under your chosen monthly return rate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Hypothetical Monthly Rate
            </div>
            <div className="flex items-center gap-3 mt-1">
              <input
                type="range"
                min={1}
                max={25}
                step={0.5}
                value={monthlyRatePct}
                onChange={(e) => setMonthlyRatePct(Number(e.target.value))}
                className="w-28 accent-violet-500 cursor-pointer"
              />
              <span className="font-mono-num text-base font-bold text-amber-300 min-w-[56px]">
                {monthlyRatePct}% / mo
              </span>
            </div>
          </div>

          <div className="border-l border-white/10 pl-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Custom Capital ($)
            </div>
            <input
              type="number"
              min={50}
              max={1000000}
              value={customPrincipal}
              onChange={(e) => setCustomPrincipal(Math.max(50, Number(e.target.value) || 50))}
              className="mt-1 w-28 rounded-lg border border-violet-500/30 bg-[#090913] px-2.5 py-1 font-mono-num text-sm font-semibold text-white outline-none focus:border-amber-400"
            />
          </div>
        </div>
      </div>

      {/* Custom Bar Projection Strip */}
      <div className="mt-5 rounded-xl bg-[#080812] border border-white/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            Starting <span className="font-mono-num font-bold text-white">${customPrincipal.toLocaleString()}</span>{" "}
            at <span className="font-mono-num font-bold text-violet-300">{monthlyRatePct}%/mo</span>
          </div>
          <div className="text-xs text-slate-300">
            Month 12 Projection:{" "}
            <span className="font-mono-num text-base font-extrabold text-amber-300">
              ${month12Custom.toLocaleString()}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-12 gap-1.5 items-end h-20">
          {customCurve.map((pt) => {
            const pct = Math.max(12, Math.round((pt.value / month12Custom) * 100));
            return (
              <div key={pt.month} className="group relative flex flex-col items-center justify-end h-full">
                <div
                  style={{ height: `${pct}%` }}
                  className="w-full rounded-t-md bg-gradient-to-t from-violet-600/80 via-purple-500/80 to-amber-400/90 transition-all duration-300 group-hover:brightness-125"
                  title={`Month ${pt.month}: $${pt.value.toLocaleString()}`}
                />
                <span className="mt-1 text-[10px] font-mono-num text-slate-500">M{pt.month}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 12-Month Matrix Table */}
      {!compact && (
        <div className="mt-5 overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-violet-950/50 text-slate-200 border-b border-white/10">
                <th className="py-2.5 px-3 font-semibold sticky left-0 bg-[#121024] z-10">Capital</th>
                {MONTHS.map((m) => (
                  <th key={m} className="py-2.5 px-2.5 font-mono-num text-right whitespace-nowrap text-slate-300">
                    M{m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {matrix.map((row) => (
                <tr key={row.principal} className="hover:bg-violet-500/5 transition-colors">
                  <td className="py-2.5 px-3 font-mono-num font-bold text-amber-300 sticky left-0 bg-[#0d0d1a] z-10">
                    ${row.principal.toLocaleString()}
                  </td>
                  {row.months.map((val, idx) => (
                    <td
                      key={idx}
                      className={`py-2.5 px-2.5 font-mono-num text-right whitespace-nowrap ${
                        idx === 11 ? "font-bold text-emerald-300" : "text-slate-300"
                      }`}
                    >
                      ${val.toLocaleString()}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-slate-700/60 bg-slate-900/60 px-3 py-2 text-[11px] text-slate-400">
        <Info className="h-4 w-4 shrink-0 text-violet-400 mt-0.5" />
        <span>
          <strong>Educational Projection Only:</strong> Figures illustrate pure compound math (`P × (1 + r)^n`) and are
          not guaranteed returns. Leveraged derivatives involve substantial market risk and potential loss of capital.
        </span>
      </div>
    </div>
  );
}
