import { NextRequest } from "next/server";
import { jsonOk, withRateLimit } from "@/lib/api-helpers";
import { reconcileAllWallets } from "@/lib/db";
import { getMarketEngineMetrics } from "@/lib/market-engine";
import { getWsHubStats } from "@/lib/ws-hub";

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "health", 300, 100);
  if (limited) return limited;

  const market = getMarketEngineMetrics();
  const ws = getWsHubStats();
  const recon = reconcileAllWallets();

  const wsGateway = Boolean(
    (globalThis as unknown as { __rmWealthCustomServer?: boolean }).__rmWealthCustomServer
  );

  return jsonOk({
    service: "rm-wealth",
    status: "healthy",
    wsGateway,
    timestamp: new Date().toISOString(),
    market,
    ws,
    ledgerIntegrity: {
      balanced: recon.ok,
      walletsChecked: recon.checkedCount,
      mismatches: recon.mismatches,
    },
  });
}
