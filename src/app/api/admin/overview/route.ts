import { NextRequest } from "next/server";
import { jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { getDb, reconcileAllWallets } from "@/lib/db";
import { getMarketEngineMetrics } from "@/lib/market-engine";
import { getWsHubStats } from "@/lib/ws-hub";

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "admin_overview", 120, 40);
  if (limited) return limited;

  const auth = await requireAuth(req, { adminOnly: true });
  if ("response" in auth) return auth.response;

  const db = getDb();
  const kycQueue = db
    .prepare(
      `SELECT k.*, u.uid, u.email, u.full_name, u.country, u.bep20_address
       FROM kyc_profiles k
       JOIN users u ON u.id = k.user_id
       ORDER BY CASE WHEN k.advanced_status = 'PENDING' THEN 0 ELSE 1 END, k.id DESC LIMIT 30`
    )
    .all();

  const deposits = db
    .prepare(
      `SELECT d.*, u.uid, u.email
       FROM deposit_orders d
       JOIN users u ON u.id = d.user_id
       ORDER BY CASE WHEN d.status = 'PENDING' THEN 0 ELSE 1 END, d.id DESC LIMIT 40`
    )
    .all();

  const withdrawals = db
    .prepare(
      `SELECT w.*, u.uid, u.email
       FROM withdrawal_requests w
       JOIN users u ON u.id = w.user_id
       ORDER BY CASE WHEN w.status IN ('REQUESTED', 'VERIFIED') THEN 0 ELSE 1 END, w.id DESC LIMIT 40`
    )
    .all();

  const tickets = db
    .prepare(
      `SELECT t.*, u.uid, u.email
       FROM support_tickets t
       JOIN users u ON u.id = t.user_id
       ORDER BY CASE WHEN t.status = 'OPEN' THEN 0 ELSE 1 END, t.id DESC LIMIT 40`
    )
    .all();

  const reconciliation = reconcileAllWallets();
  const marketMetrics = getMarketEngineMetrics();
  const wsMetrics = getWsHubStats();

  return jsonOk({
    kycQueue,
    deposits,
    withdrawals,
    tickets,
    reconciliation,
    telemetry: {
      market: marketMetrics,
      ws: wsMetrics,
    },
  });
}
