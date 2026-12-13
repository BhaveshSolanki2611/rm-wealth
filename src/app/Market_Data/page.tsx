"use client";

import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { TradingTerminal } from "@/components/TradingTerminal";

export default function PerpetualMarketDataPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading Perpetual Terminal...</div>}>
        <TradingTerminal terminalType="PERPETUAL" />
      </Suspense>
    </AppShell>
  );
}
